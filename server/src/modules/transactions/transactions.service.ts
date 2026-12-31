import crypto from "node:crypto";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { pool } from "../../config/db.js";

export type CurrencyCode = "COP" | "USD";

export interface TransactionRow extends RowDataPacket {
  id: string;
  category_id: string | null;
  debt_id: string | null;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
  type: "gasto" | "ingreso";
  amount: string;
  currency: CurrencyCode;
  fx_rate: string | null;
  description: string;
  occurred_at: Date;
  origin: "web" | "whatsapp";
  created_at: Date;
}

function getBogotaTodayIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function parseOccurredAt(value?: string): Date {
  const isoDay = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : getBogotaTodayIso();
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${isoDay}T12:00:00-05:00`);
  }
  return new Date(value);
}

async function ensureCategoryOwnership(userId: string, categoryId: string): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT id FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1",
    [categoryId, userId]
  );
  return rows.length > 0;
}

async function ensureDebtOwnership(userId: string, debtId: string): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT id FROM debts WHERE id = ? AND user_id = ? AND deleted_at IS NULL LIMIT 1",
    [debtId, userId]
  );
  return rows.length > 0;
}

async function getUserDefaultCurrency(userId: string): Promise<CurrencyCode> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT currency FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1",
    [userId]
  );
  const raw = rows[0]?.currency;
  return raw === "USD" ? "USD" : "COP";
}

export async function listTransactions(
  userId: string,
  filters: {
    type?: "gasto" | "ingreso" | undefined;
    currency?: CurrencyCode | undefined;
    categoryId?: string | undefined;
    debtId?: string | undefined;
    from?: string | undefined;
    to?: string | undefined;
    limit: number;
    offset: number;
  }
) {
  const safeLimit = Math.min(Math.max(filters.limit || 20, 1), 100);
  const safeOffset = Math.max(filters.offset || 0, 0);

  const conditions: string[] = ["t.user_id = ?", "t.deleted_at IS NULL"];
  const params: (string | number)[] = [userId];

  if (filters.type) {
    conditions.push("t.type = ?");
    params.push(filters.type);
  }
  if (filters.currency) {
    conditions.push("t.currency = ?");
    params.push(filters.currency);
  }
  if (filters.categoryId) {
    conditions.push("t.category_id = ?");
    params.push(filters.categoryId);
  }
  if (filters.debtId) {
    conditions.push("t.debt_id = ?");
    params.push(filters.debtId);
  }
  if (filters.from) {
    conditions.push("t.occurred_at >= ?");
    params.push(filters.from);
  }
  if (filters.to) {
    conditions.push("t.occurred_at <= ?");
    params.push(filters.to);
  }

  params.push(safeLimit, safeOffset);

  const [rows] = await pool.query<TransactionRow[]>(
    `SELECT t.id, t.category_id, t.debt_id, c.name AS category_name, c.icon AS category_icon,
            c.color AS category_color, t.type, t.amount, t.currency, t.fx_rate,
            t.description, t.occurred_at, t.origin, t.created_at
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id AND c.deleted_at IS NULL
     WHERE ${conditions.join(" AND ")}
     ORDER BY t.occurred_at DESC, t.created_at DESC
     LIMIT ? OFFSET ?`,
    params
  );

  return rows;
}

export async function createTransaction(
  userId: string,
  input: {
    categoryId?: string | null | undefined;
    debtId?: string | null | undefined;
    type: "gasto" | "ingreso";
    amount: number;
    currency?: CurrencyCode | undefined;
    fxRate?: number | null | undefined;
    description: string;
    occurredAt?: string | undefined;
  }
) {
  if (input.categoryId) {
    const validCat = await ensureCategoryOwnership(userId, input.categoryId);
    if (!validCat) throw new Error("CATEGORY_NOT_FOUND");
  }
  if (input.debtId) {
    const validDebt = await ensureDebtOwnership(userId, input.debtId);
    if (!validDebt) throw new Error("DEBT_NOT_FOUND");
  }

  const id = crypto.randomUUID();
  const occurredAt = parseOccurredAt(input.occurredAt);
  const currency = input.currency ?? (await getUserDefaultCurrency(userId));
  const fxRate = input.fxRate ?? null;

  await pool.query(
    `INSERT INTO transactions
       (id, user_id, category_id, debt_id, type, amount, currency, fx_rate, description, occurred_at, origin)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'web')`,
    [
      id,
      userId,
      input.categoryId ?? null,
      input.debtId ?? null,
      input.type,
      input.amount,
      currency,
      fxRate,
      input.description.trim(),
      occurredAt
    ]
  );

  const [rows] = await pool.query<TransactionRow[]>(
    `SELECT t.id, t.category_id, t.debt_id, c.name AS category_name, c.icon AS category_icon,
            c.color AS category_color, t.type, t.amount, t.currency, t.fx_rate,
            t.description, t.occurred_at, t.origin, t.created_at
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id AND c.deleted_at IS NULL
     WHERE t.id = ? AND t.user_id = ? LIMIT 1`,
    [id, userId]
  );
  return rows[0];
}

export async function updateTransaction(
  userId: string,
  txId: string,
  input: {
    categoryId?: string | null | undefined;
    debtId?: string | null | undefined;
    type?: "gasto" | "ingreso" | undefined;
    amount?: number | undefined;
    currency?: CurrencyCode | undefined;
    fxRate?: number | null | undefined;
    description?: string | undefined;
    occurredAt?: string | undefined;
  }
) {
  if (input.categoryId) {
    const validCat = await ensureCategoryOwnership(userId, input.categoryId);
    if (!validCat) throw new Error("CATEGORY_NOT_FOUND");
  }
  if (input.debtId) {
    const validDebt = await ensureDebtOwnership(userId, input.debtId);
    if (!validDebt) throw new Error("DEBT_NOT_FOUND");
  }

  const [result] = await pool.query<ResultSetHeader>(
    `UPDATE transactions
     SET category_id = CASE WHEN ? THEN ? ELSE category_id END,
         debt_id = CASE WHEN ? THEN ? ELSE debt_id END,
         type = COALESCE(?, type),
         amount = COALESCE(?, amount),
         currency = COALESCE(?, currency),
         fx_rate = CASE WHEN ? THEN ? ELSE fx_rate END,
         description = COALESCE(?, description),
         occurred_at = COALESCE(?, occurred_at)
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [
      input.categoryId !== undefined,
      input.categoryId ?? null,
      input.debtId !== undefined,
      input.debtId ?? null,
      input.type ?? null,
      input.amount ?? null,
      input.currency ?? null,
      input.fxRate !== undefined,
      input.fxRate ?? null,
      input.description ? input.description.trim() : null,
      input.occurredAt ? parseOccurredAt(input.occurredAt) : null,
      txId,
      userId
    ]
  );

  if (result.affectedRows === 0) return null;

  const [rows] = await pool.query<TransactionRow[]>(
    `SELECT t.id, t.category_id, t.debt_id, c.name AS category_name, c.icon AS category_icon,
            c.color AS category_color, t.type, t.amount, t.currency, t.fx_rate,
            t.description, t.occurred_at, t.origin, t.created_at
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id AND c.deleted_at IS NULL
     WHERE t.id = ? AND t.user_id = ? LIMIT 1`,
    [txId, userId]
  );
  return rows[0] ?? null;
}

export async function softDeleteTransaction(userId: string, txId: string): Promise<boolean> {
  const [result] = await pool.query<ResultSetHeader>(
    `UPDATE transactions
     SET deleted_at = NOW()
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [txId, userId]
  );
  return result.affectedRows > 0;
}