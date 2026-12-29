import crypto from "node:crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import type { RowDataPacket } from "mysql2";
import { pool } from "../../config/db.js";
import { env } from "../../config/env.js";
import { sendOtpEmail } from "../../config/email.js";
import { generateNumericOtp, hashSecret, safeCompareHex } from "../../utils/crypto.js";

interface UserRow extends RowDataPacket {
  id: string;
  email: string;
  password_hash: string | null;
  full_name: string;
  role: "user" | "admin";
  is_email_verified: number;
}

interface OtpRow extends RowDataPacket {
  id: string;
  user_id: string;
  code_hash: string;
  attempts: number;
  expires_at: Date;
}

export async function registerUser(input: { fullName: string; email: string; password: string }) {
  const [existing] = await pool.query<UserRow[]>(
    "SELECT id FROM users WHERE email = ? LIMIT 1",
    [input.email]
  );
  if (existing.length > 0) {
    throw new Error("EMAIL_ALREADY_EXISTS");
  }

  const userId = crypto.randomUUID();
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

  await pool.query(
    `INSERT INTO users (id, email, password_hash, full_name, role, is_email_verified)
     VALUES (?, ?, ?, ?, 'user', FALSE)`,
    [userId, input.email, passwordHash, input.fullName]
  );

  const otp = generateNumericOtp();
  const otpHash = hashSecret(otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await pool.query(
    `INSERT INTO otp_codes (id, user_id, code_hash, purpose, expires_at)
     VALUES (?, ?, ?, 'verify_email', ?)`,
    [crypto.randomUUID(), userId, otpHash, expiresAt]
  );

  await sendOtpEmail({ to: input.email, code: otp, purpose: "Verificación de cuenta" });
  return { userId, email: input.email };
}

export async function verifyEmailOtp(email: string, code: string) {
  const [users] = await pool.query<UserRow[]>(
    "SELECT id, is_email_verified FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1",
    [email]
  );
  const user = users[0];
  if (!user) throw new Error("INVALID_OTP");

  const [otps] = await pool.query<OtpRow[]>(
    `SELECT id, user_id, code_hash, attempts, expires_at
     FROM otp_codes
     WHERE user_id = ? AND purpose = 'verify_email' AND used_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [user.id]
  );
  const otp = otps[0];
  if (!otp || otp.attempts >= 3 || new Date(otp.expires_at) < new Date()) {
    throw new Error("INVALID_OTP");
  }

  const candidateHash = hashSecret(code);
  if (!safeCompareHex(candidateHash, otp.code_hash)) {
    await pool.query("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?", [otp.id]);
    throw new Error("INVALID_OTP");
  }

  await pool.query("UPDATE otp_codes SET used_at = NOW() WHERE id = ?", [otp.id]);
  await pool.query("UPDATE users SET is_email_verified = TRUE WHERE id = ?", [user.id]);
}

export async function loginUser(input: {
  email: string;
  password: string;
  userAgent: string;
  ipAddress: string;
}) {
  const [users] = await pool.query<UserRow[]>(
    `SELECT id, email, password_hash, full_name, role, is_email_verified
     FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1`,
    [input.email]
  );
  const user = users[0];
  if (!user || !user.password_hash) throw new Error("INVALID_CREDENTIALS");

  const valid = await argon2.verify(user.password_hash, input.password);
  if (!valid) throw new Error("INVALID_CREDENTIALS");
  if (!user.is_email_verified) throw new Error("EMAIL_NOT_VERIFIED");

  const accessToken = jwt.sign(
    { sub: user.id, role: user.role },
    env.JWT_ACCESS_SECRET,
    { expiresIn: "15m" }
  );

  const refreshToken = crypto.randomBytes(48).toString("hex");
  const refreshHash = hashSecret(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO sessions (id, user_id, refresh_token_hash, user_agent, ip_address, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), user.id, refreshHash, input.userAgent.slice(0, 255), input.ipAddress, expiresAt]
  );

  return {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role }
  };
}