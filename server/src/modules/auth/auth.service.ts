import crypto from "node:crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import type { RowDataPacket } from "mysql2";
import { pool } from "../../config/db.js";
import { env } from "../../config/env.js";
import { sendOtpEmail } from "../../config/email.js";
import { generateNumericOtp, hashSecret, safeCompareHex } from "../../utils/crypto.js";

const MAX_ACTIVE_SESSIONS_PER_USER = 5;
const IDLE_SESSION_TIMEOUT_MS = 24 * 60 * 60 * 1000;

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

interface SessionRow extends RowDataPacket {
  id: string;
  user_id: string;
  last_seen_at: Date;
  expires_at: Date;
  revoked_at: Date | null;
  role: "user" | "admin";
  email: string;
  full_name: string;
}

export interface LoginAuditContext {
  userId: string;
  status: "Exitoso" | "Fallido";
}

function signAccessToken(userId: string, role: "user" | "admin", sessionId: string): string {
  return jwt.sign(
    { sub: userId, role, sid: sessionId },
    env.JWT_ACCESS_SECRET,
    { expiresIn: "60m", algorithm: "HS256" }
  );
}

async function pruneOldSessions(userId: string): Promise<void> {
  await pool.query(
    `UPDATE sessions
     SET revoked_at = NOW()
     WHERE user_id = ?
       AND revoked_at IS NULL
       AND id NOT IN (
         SELECT id FROM (
           SELECT id FROM sessions
           WHERE user_id = ? AND revoked_at IS NULL
           ORDER BY created_at DESC
           LIMIT ?
         ) AS keep_sessions
       )`,
    [userId, userId, MAX_ACTIVE_SESSIONS_PER_USER - 1]
  );
}

export async function registerUser(input: { fullName: string; email: string; password: string }) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const [existing] = await pool.query<UserRow[]>(
    "SELECT id FROM users WHERE email = ? LIMIT 1",
    [normalizedEmail]
  );
  if (existing.length > 0) {
    throw new Error("EMAIL_ALREADY_EXISTS");
  }

  const userId = crypto.randomUUID();
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

  await pool.query(
    `INSERT INTO users (id, email, password_hash, full_name, role, is_email_verified)
     VALUES (?, ?, ?, ?, 'user', FALSE)`,
    [userId, normalizedEmail, passwordHash, input.fullName.trim()]
  );

  const otp = generateNumericOtp();
  const otpHash = hashSecret(otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await pool.query(
    `INSERT INTO otp_codes (id, user_id, code_hash, purpose, expires_at)
     VALUES (?, ?, ?, 'verify_email', ?)`,
    [crypto.randomUUID(), userId, otpHash, expiresAt]
  );

  await sendOtpEmail({ to: normalizedEmail, code: otp, purpose: "Verificación de cuenta" });
  return { userId, email: normalizedEmail };
}

export async function verifyEmailOtp(email: string, code: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const [users] = await pool.query<UserRow[]>(
    "SELECT id, is_email_verified FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1",
    [normalizedEmail]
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
  onAudit?: (audit: LoginAuditContext) => Promise<void> | void;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const [users] = await pool.query<UserRow[]>(
    `SELECT id, email, password_hash, full_name, role, is_email_verified
     FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1`,
    [normalizedEmail]
  );
  const user = users[0];
  if (!user || !user.password_hash) throw new Error("INVALID_CREDENTIALS");

  const valid = await argon2.verify(user.password_hash, input.password);
  if (!valid) {
    await input.onAudit?.({ userId: user.id, status: "Fallido" });
    throw new Error("INVALID_CREDENTIALS");
  }
  if (!user.is_email_verified) {
    await input.onAudit?.({ userId: user.id, status: "Fallido" });
    throw new Error("EMAIL_NOT_VERIFIED");
  }

  await pruneOldSessions(user.id);

  const sessionId = crypto.randomUUID();
  const accessToken = signAccessToken(user.id, user.role, sessionId);

  const refreshToken = crypto.randomBytes(48).toString("hex");
  const refreshHash = hashSecret(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO sessions (id, user_id, refresh_token_hash, user_agent, ip_address, last_seen_at, expires_at)
     VALUES (?, ?, ?, ?, ?, NOW(), ?)`,
    [sessionId, user.id, refreshHash, input.userAgent.slice(0, 255), input.ipAddress, expiresAt]
  );

  await input.onAudit?.({ userId: user.id, status: "Exitoso" });

  return {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role }
  };
}

export async function rotateRefreshToken(input: {
  refreshToken: string;
  userAgent: string;
  ipAddress: string;
}) {
  const tokenHash = hashSecret(input.refreshToken);
  const [rows] = await pool.query<SessionRow[]>(
    `SELECT s.id, s.user_id, s.last_seen_at, s.expires_at, s.revoked_at, u.role, u.email, u.full_name
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.refresh_token_hash = ? AND u.deleted_at IS NULL
     LIMIT 1`,
    [tokenHash]
  );

  const session = rows[0];
  if (!session) throw new Error("INVALID_REFRESH");

  if (session.revoked_at) {
    await pool.query("UPDATE sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL", [
      session.user_id
    ]);
    throw new Error("TOKEN_REUSE_DETECTED");
  }

  if (new Date(session.expires_at) < new Date()) {
    throw new Error("INVALID_REFRESH");
  }

  if (Date.now() - new Date(session.last_seen_at).getTime() > IDLE_SESSION_TIMEOUT_MS) {
    await pool.query("UPDATE sessions SET revoked_at = NOW() WHERE id = ?", [session.id]);
    throw new Error("SESSION_IDLE_EXPIRED");
  }

  await pool.query("UPDATE sessions SET revoked_at = NOW() WHERE id = ?", [session.id]);

  const nextSessionId = crypto.randomUUID();
  const accessToken = signAccessToken(session.user_id, session.role, nextSessionId);
  const newRefreshToken = crypto.randomBytes(48).toString("hex");
  const newRefreshHash = hashSecret(newRefreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO sessions (id, user_id, refresh_token_hash, user_agent, ip_address, last_seen_at, expires_at)
     VALUES (?, ?, ?, ?, ?, NOW(), ?)`,
    [nextSessionId, session.user_id, newRefreshHash, input.userAgent.slice(0, 255), input.ipAddress, expiresAt]
  );

  return {
    accessToken,
    refreshToken: newRefreshToken,
    user: { id: session.user_id, email: session.email, fullName: session.full_name, role: session.role }
  };
}

export async function logoutSession(refreshToken?: string) {
  if (!refreshToken) return;
  const tokenHash = hashSecret(refreshToken);
  await pool.query("UPDATE sessions SET revoked_at = NOW() WHERE refresh_token_hash = ?", [tokenHash]);
}

export async function requestPasswordReset(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const [users] = await pool.query<UserRow[]>(
    "SELECT id, email FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1",
    [normalizedEmail]
  );
  const user = users[0];
  if (!user) return;

  const otp = generateNumericOtp();
  const otpHash = hashSecret(otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await pool.query(
    `INSERT INTO otp_codes (id, user_id, code_hash, purpose, expires_at)
     VALUES (?, ?, ?, 'reset_password', ?)`,
    [crypto.randomUUID(), user.id, otpHash, expiresAt]
  );

  await sendOtpEmail({ to: user.email, code: otp, purpose: "Recuperación de contraseña" });
}

export async function resetPasswordWithOtp(input: { email: string; code: string; newPassword: string }) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const [users] = await pool.query<UserRow[]>(
    "SELECT id FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1",
    [normalizedEmail]
  );
  const user = users[0];
  if (!user) throw new Error("INVALID_OTP");

  const [otps] = await pool.query<OtpRow[]>(
    `SELECT id, user_id, code_hash, attempts, expires_at
     FROM otp_codes
     WHERE user_id = ? AND purpose = 'reset_password' AND used_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [user.id]
  );
  const otp = otps[0];
  if (!otp || otp.attempts >= 3 || new Date(otp.expires_at) < new Date()) {
    throw new Error("INVALID_OTP");
  }

  const candidateHash = hashSecret(input.code);
  if (!safeCompareHex(candidateHash, otp.code_hash)) {
    await pool.query("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?", [otp.id]);
    throw new Error("INVALID_OTP");
  }

  const newHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });

  await pool.query("UPDATE otp_codes SET used_at = NOW() WHERE id = ?", [otp.id]);
  await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [newHash, user.id]);
  await pool.query("UPDATE sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL", [user.id]);
}

export async function getUserById(userId: string) {
  const [rows] = await pool.query<any[]>(
    "SELECT id, email, full_name AS fullName, role FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1",
    [userId]
  );

  const user = rows[0];
  if (!user) return null;

  return {
    id: user.id as string,
    email: user.email as string,
    fullName: user.fullName as string,
    role: user.role as "user" | "admin"
  };
}