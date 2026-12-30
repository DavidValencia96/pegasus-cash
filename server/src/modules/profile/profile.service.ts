import type { RowDataPacket } from "mysql2";
import argon2 from "argon2";
import { pool } from "../../config/db.js";

export type CurrencyCode = "COP" | "USD";

export interface UserProfileRecord extends RowDataPacket {
  id: string;
  email: string;
  full_name: string | null;
  role: "user" | "admin";
  whatsapp_phone: string | null;
  whatsapp_verified: number | boolean;
  currency: CurrencyCode;
  is_email_verified: number | boolean;
  created_at: string;
}

export interface LoginHistoryRow extends RowDataPacket {
  id: number;
  ip_address: string;
  user_agent: string | null;
  device_info: string | null;
  location: string | null;
  status: "Exitoso" | "Fallido";
  created_at: string;
}

export interface UpdateProfileInput {
  full_name: string;
  whatsapp_phone: string | null;
  currency: CurrencyCode;
}

export interface UpdatePasswordInput {
  current_password: string;
  new_password: string;
}

const PROFILE_COLUMNS = `
  id,
  email,
  full_name,
  role,
  whatsapp_phone,
  whatsapp_verified,
  currency,
  is_email_verified,
  created_at
`;

export async function getProfileByUserId(userId: string): Promise<UserProfileRecord | null> {
  const [rows] = await pool.query<UserProfileRecord[]>(
    `SELECT ${PROFILE_COLUMNS}
     FROM users
     WHERE id = ? AND deleted_at IS NULL
     LIMIT 1`,
    [userId]
  );

  return rows[0] ?? null;
}

export async function updateProfileByUserId(
  userId: string,
  input: UpdateProfileInput
): Promise<UserProfileRecord | null> {
  const normalizedPhone = input.whatsapp_phone
    ? input.whatsapp_phone.replace(/[^\d]/g, "") || null
    : null;

  await pool.query(
    `UPDATE users
     SET full_name = ?,
         whatsapp_phone = ?,
         currency = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [input.full_name.trim(), normalizedPhone, input.currency, userId]
  );

  return getProfileByUserId(userId);
}

export async function updatePasswordByUserId(
  userId: string,
  input: UpdatePasswordInput
): Promise<{ ok: boolean; error?: string; status?: number }> {
  const [rows] = await pool.query<Array<RowDataPacket & { password_hash: string | null }>>(
    `SELECT password_hash
     FROM users
     WHERE id = ? AND deleted_at IS NULL
     LIMIT 1`,
    [userId]
  );

  const user = rows[0];
  if (!user) {
    return { ok: false, error: "Usuario no encontrado", status: 404 };
  }

  if (!user.password_hash) {
    return {
      ok: false,
      error: "Esta cuenta no tiene contraseña configurada",
      status: 400,
    };
  }

  const validCurrent = await argon2.verify(user.password_hash, input.current_password);
  if (!validCurrent) {
    return { ok: false, error: "La contraseña actual es incorrecta", status: 400 };
  }

  const newHash = await argon2.hash(input.new_password, {
    type: argon2.argon2id,
  });

  await pool.query(
    `UPDATE users
     SET password_hash = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [newHash, userId]
  );

  await pool.query(
    `UPDATE sessions
     SET revoked_at = NOW()
     WHERE user_id = ? AND revoked_at IS NULL`,
    [userId]
  );

  return { ok: true };
}

export async function getLoginHistoryByUserId(
  userId: string,
  limit: number,
  offset: number
): Promise<{ items: LoginHistoryRow[]; hasMore: boolean }> {
  const safeLimit = Math.min(Math.max(limit || 10, 1), 50);
  const safeOffset = Math.max(offset || 0, 0);

  const [rows] = await pool.query<LoginHistoryRow[]>(
    `SELECT id, ip_address, user_agent, device_info, location, status, created_at
     FROM login_history
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [userId, safeLimit, safeOffset]
  );

  return {
    items: rows,
    hasMore: rows.length === safeLimit,
  };
}