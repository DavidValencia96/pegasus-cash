import crypto from "node:crypto";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { pool } from "../../config/db.js";

export interface CategoryRow extends RowDataPacket {
  id: string;
  name: string;
  type: "gasto" | "ingreso" | "deuda";
  icon: string;
  color: string;
  monthly_limit: string | null;
  created_at: Date;
}

export async function listCategories(userId: string) {
  const [rows] = await pool.query<CategoryRow[]>(
    `SELECT id, name, type, icon, color, monthly_limit, created_at
     FROM categories
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY type ASC, name ASC`,
    [userId]
  );
  return rows;
}

export async function createCategory(
  userId: string,
  input: {
    name: string;
    type: "gasto" | "ingreso" | "deuda";
    icon: string;
    color: string;
    monthlyLimit?: number | null | undefined;
  }
) {
  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO categories (id, user_id, name, type, icon, color, monthly_limit)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, input.name.trim(), input.type, input.icon, input.color, input.monthlyLimit ?? null]
  );

  const [rows] = await pool.query<CategoryRow[]>(
    `SELECT id, name, type, icon, color, monthly_limit, created_at
     FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
    [id, userId]
  );
  return rows[0];
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  input: {
    name?: string | undefined;
    type?: "gasto" | "ingreso" | "deuda" | undefined;
    icon?: string | undefined;
    color?: string | undefined;
    monthlyLimit?: number | null | undefined;
  }
) {
  const [result] = await pool.query<ResultSetHeader>(
    `UPDATE categories
     SET name = COALESCE(?, name),
         type = COALESCE(?, type),
         icon = COALESCE(?, icon),
         color = COALESCE(?, color),
         monthly_limit = CASE WHEN ? THEN ? ELSE monthly_limit END
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [
      input.name ? input.name.trim() : null,
      input.type ?? null,
      input.icon ?? null,
      input.color ?? null,
      input.monthlyLimit !== undefined,
      input.monthlyLimit ?? null,
      categoryId,
      userId
    ]
  );

  if (result.affectedRows === 0) return null;

  const [rows] = await pool.query<CategoryRow[]>(
    `SELECT id, name, type, icon, color, monthly_limit, created_at
     FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1`,
    [categoryId, userId]
  );
  return rows[0] ?? null;
}

export async function softDeleteCategory(userId: string, categoryId: string): Promise<boolean> {
  const [result] = await pool.query<ResultSetHeader>(
    `UPDATE categories
     SET deleted_at = NOW()
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [categoryId, userId]
  );
  return result.affectedRows > 0;
}