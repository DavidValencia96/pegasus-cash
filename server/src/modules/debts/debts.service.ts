import crypto from "node:crypto";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { pool } from "../../config/db.js";

export type DebtCurrency = "COP" | "USD";

export interface DebtRow extends RowDataPacket {
  id: string;
  category_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
  creditor: string;
  currency: DebtCurrency;
  total_amount: string;
  paid_amount: string;
  due_date: string | null;
  status: "pendiente" | "parcial" | "pagada";
  notes: string | null;
  created_at: Date;
}

function computeStatus(total: number, paid: number): "pendiente" | "parcial" | "pagada" {
  if (paid <= 0) return "pendiente";
  if (paid >= total) return "pagada";
  return "parcial";
}

async function ensureCategoryOwnership(userId: string, categoryId: string): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT id FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1",
    [categoryId, userId]
  );
  return rows.length > 0;
}

export async function listDebts(userId: string) {
  const [rows] = await pool.query<DebtRow[]>(
    `SELECT d.id, d.category_id, c.name AS category_name, c.icon AS category_icon,
            c.color AS category_color, d.creditor, d.currency, d.total_amount, d.paid_amount,
            d.due_date, d.status, d.notes, d.created_at
     FROM debts d
     LEFT JOIN categories c ON c.id = d.category_id AND c.user_id = d.user_id AND c.deleted_at IS NULL
     WHERE d.user_id = ? AND d.deleted_at IS NULL
     ORDER BY d.status ASC, d.due_date ASC, d.created_at DESC`,
    [userId]
  );
  return rows;
}

export async function createDebt(
  userId: string,
  input: {
    categoryId?: string | null | undefined;
    creditor: string;
    currency?: DebtCurrency | undefined;
    totalAmount: number;
    paidAmount: number;
    dueDate?: string | null | undefined;
    notes?: string | null | undefined;
  }
) {
  if (input.paidAmount > input.totalAmount) throw new Error("PAID_EXCEEDS_TOTAL");
  if (input.categoryId) {
    const validCat = await ensureCategoryOwnership(userId, input.categoryId);
    if (!validCat) throw new Error("CATEGORY_NOT_FOUND");
  }

  const id = crypto.randomUUID();
  const currency: DebtCurrency = input.currency === "USD" ? "USD" : "COP";
  const status = computeStatus(input.totalAmount, input.paidAmount);

  await pool.query(
    `INSERT INTO debts (id, user_id, category_id, creditor, currency, total_amount, paid_amount, due_date, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      userId,
      input.categoryId ?? null,
      input.creditor.trim(),
      currency,
      input.totalAmount,
      input.paidAmount,
      input.dueDate ?? null,
      status,
      input.notes ? input.notes.trim() : null
    ]
  );

  const [rows] = await pool.query<DebtRow[]>(
    `SELECT d.id, d.category_id, c.name AS category_name, c.icon AS category_icon,
            c.color AS category_color, d.creditor, d.currency, d.total_amount, d.paid_amount,
            d.due_date, d.status, d.notes, d.created_at
     FROM debts d
     LEFT JOIN categories c ON c.id = d.category_id AND c.user_id = d.user_id AND c.deleted_at IS NULL
     WHERE d.id = ? AND d.user_id = ? LIMIT 1`,
    [id, userId]
  );
  return rows[0];
}

export async function updateDebt(
  userId: string,
  debtId: string,
  input: {
    categoryId?: string | null | undefined;
    creditor?: string | undefined;
    currency?: DebtCurrency | undefined;
    totalAmount?: number | undefined;
    paidAmount?: number | undefined;
    dueDate?: string | null | undefined;
    notes?: string | null | undefined;
  }
) {
  const [currentRows] = await pool.query<DebtRow[]>(
    "SELECT id, total_amount, paid_amount FROM debts WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1",
    [debtId, userId]
  );
  const current = currentRows[0];
  if (!current) return null;

  if (input.categoryId) {
    const validCat = await ensureCategoryOwnership(userId, input.categoryId);
    if (!validCat) throw new Error("CATEGORY_NOT_FOUND");
  }

  const nextTotal = input.totalAmount ?? Number(current.total_amount);
  const nextPaid = input.paidAmount ?? Number(current.paid_amount);
  if (nextPaid > nextTotal) throw new Error("PAID_EXCEEDS_TOTAL");

  const nextStatus = computeStatus(nextTotal, nextPaid);

  const [result] = await pool.query<ResultSetHeader>(
    `UPDATE debts
     SET category_id = CASE WHEN ? THEN ? ELSE category_id END,
         creditor = COALESCE(?, creditor),
         currency = COALESCE(?, currency),
         total_amount = ?,
         paid_amount = ?,
         due_date = CASE WHEN ? THEN ? ELSE due_date END,
         status = ?,
         notes = CASE WHEN ? THEN ? ELSE notes END
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [
      input.categoryId !== undefined,
      input.categoryId ?? null,
      input.creditor ? input.creditor.trim() : null,
      input.currency ?? null,
      nextTotal,
      nextPaid,
      input.dueDate !== undefined,
      input.dueDate ?? null,
      nextStatus,
      input.notes !== undefined,
      input.notes ? input.notes.trim() : null,
      debtId,
      userId
    ]
  );

  if (result.affectedRows === 0) return null;

  const [rows] = await pool.query<DebtRow[]>(
    `SELECT d.id, d.category_id, c.name AS category_name, c.icon AS category_icon,
            c.color AS category_color, d.creditor, d.currency, d.total_amount, d.paid_amount,
            d.due_date, d.status, d.notes, d.created_at
     FROM debts d
     LEFT JOIN categories c ON c.id = d.category_id AND c.user_id = d.user_id AND c.deleted_at IS NULL
     WHERE d.id = ? AND d.user_id = ? LIMIT 1`,
    [debtId, userId]
  );
  return rows[0] ?? null;
}

export async function softDeleteDebt(userId: string, debtId: string): Promise<boolean> {
  const [result] = await pool.query<ResultSetHeader>(
    "UPDATE debts SET deleted_at = NOW() WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
    [debtId, userId]
  );
  return result.affectedRows > 0;
}