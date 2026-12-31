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
  term_months: number | null;
  status: "pendiente" | "parcial" | "pagada";
  notes: string | null;
  created_at: Date;
}

export interface DebtPaymentRow extends RowDataPacket {
  id: string;
  debt_id: string;
  user_id: string;
  amount: string;
  currency: DebtCurrency;
  recorded_as_expense: number;
  transaction_id: string | null;
  note: string | null;
  paid_at: Date;
  created_at: Date;
}

function computeStatus(total: number, paid: number): "pendiente" | "parcial" | "pagada" {
  if (paid <= 0) return "pendiente";
  if (paid >= total) return "pagada";
  return "parcial";
}

function roundDebtMoney(value: number, currency: DebtCurrency): number {
  if (!Number.isFinite(value)) return 0;
  return currency === "USD" ? Math.round(value * 100) / 100 : Math.round(value);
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
            d.due_date, d.term_months, d.status, d.notes, d.created_at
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
    termMonths?: number | null | undefined;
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
    `INSERT INTO debts (id, user_id, category_id, creditor, currency, total_amount, paid_amount, due_date, term_months, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      userId,
      input.categoryId ?? null,
      input.creditor.trim(),
      currency,
      input.totalAmount,
      input.paidAmount,
      input.dueDate ?? null,
      input.termMonths ?? null,
      status,
      input.notes ? input.notes.trim() : null
    ]
  );

  const [rows] = await pool.query<DebtRow[]>(
    `SELECT d.id, d.category_id, c.name AS category_name, c.icon AS category_icon,
            c.color AS category_color, d.creditor, d.currency, d.total_amount, d.paid_amount,
            d.due_date, d.term_months, d.status, d.notes, d.created_at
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
    termMonths?: number | null | undefined;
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
         term_months = CASE WHEN ? THEN ? ELSE term_months END,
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
      input.termMonths !== undefined,
      input.termMonths ?? null,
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
            d.due_date, d.term_months, d.status, d.notes, d.created_at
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

export async function listDebtPayments(userId: string, debtId: string) {
  const [debtRows] = await pool.query<RowDataPacket[]>(
    "SELECT id FROM debts WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1",
    [debtId, userId]
  );
  if (debtRows.length === 0) return null;

  const [rows] = await pool.query<DebtPaymentRow[]>(
    `SELECT id, debt_id, user_id, amount, currency, recorded_as_expense, transaction_id, note, paid_at, created_at
     FROM debt_payments
     WHERE debt_id = ? AND user_id = ?
     ORDER BY paid_at DESC, created_at DESC`,
    [debtId, userId]
  );
  return rows;
}

export async function recordDebtPayment(
  userId: string,
  debtId: string,
  input: {
    amount: number;
    recordAsExpense?: boolean | undefined;
    transactionId?: string | null | undefined;
    note?: string | null | undefined;
  }
) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query<DebtRow[]>(
      `SELECT id, category_id, creditor, currency, total_amount, paid_amount, due_date, term_months, status, notes, created_at
       FROM debts
       WHERE id = ? AND user_id = ? AND deleted_at IS NULL
       FOR UPDATE`,
      [debtId, userId]
    );
    const current = rows[0];
    if (!current) {
      await conn.rollback();
      return null;
    }

    const currency: DebtCurrency = current.currency === "USD" ? "USD" : "COP";
    const total = Number(current.total_amount) || 0;
    const paid = Number(current.paid_amount) || 0;
    const pending = Math.max(roundDebtMoney(total - paid, currency), 0);
    const safeAmount = roundDebtMoney(input.amount, currency);

    if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
      await conn.rollback();
      throw new Error("INVALID_PAYMENT_AMOUNT");
    }
    if (safeAmount > pending) {
      await conn.rollback();
      throw new Error("PAYMENT_EXCEEDS_PENDING");
    }

    const nextPaid = Math.min(total, roundDebtMoney(paid + safeAmount, currency));
    const nextStatus = computeStatus(total, nextPaid);

    await conn.query(
      "UPDATE debts SET paid_amount = ?, status = ? WHERE id = ? AND user_id = ?",
      [nextPaid, nextStatus, debtId, userId]
    );

    const paymentId = crypto.randomUUID();
    await conn.query(
      `INSERT INTO debt_payments
         (id, debt_id, user_id, amount, currency, recorded_as_expense, transaction_id, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        paymentId,
        debtId,
        userId,
        safeAmount,
        currency,
        input.recordAsExpense ? 1 : 0,
        input.transactionId ?? null,
        input.note?.trim() || null
      ]
    );

    const [updatedRows] = await conn.query<DebtRow[]>(
      `SELECT d.id, d.category_id, c.name AS category_name, c.icon AS category_icon,
              c.color AS category_color, d.creditor, d.currency, d.total_amount, d.paid_amount,
              d.due_date, d.term_months, d.status, d.notes, d.created_at
       FROM debts d
       LEFT JOIN categories c ON c.id = d.category_id AND c.user_id = d.user_id AND c.deleted_at IS NULL
       WHERE d.id = ? AND d.user_id = ? LIMIT 1`,
      [debtId, userId]
    );

    const [paymentRows] = await conn.query<DebtPaymentRow[]>(
      `SELECT id, debt_id, user_id, amount, currency, recorded_as_expense, transaction_id, note, paid_at, created_at
       FROM debt_payments WHERE id = ? LIMIT 1`,
      [paymentId]
    );

    await conn.commit();
    return {
      debt: updatedRows[0]!,
      payment: paymentRows[0]!
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}