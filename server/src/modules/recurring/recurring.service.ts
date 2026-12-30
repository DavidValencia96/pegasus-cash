import crypto from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "../../config/db.js";
import { createTransaction, type CurrencyCode } from "../transactions/transactions.service.js";

export type RecurrenceFrequency = "mensual" | "quincenal" | "semanal";

export interface RecurringRuleRow extends RowDataPacket {
  id: string;
  user_id: string;
  category_id: string | null;
  type: "gasto" | "ingreso";
  amount: string;
  currency: CurrencyCode;
  description: string;
  frequency: RecurrenceFrequency;
  day_of_month: number;
  active: number;
  last_applied_period: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface QuickCapturePrefsDto {
  lastType: "gasto" | "ingreso";
  lastCategoryId: string | null;
  lastExpenseCategoryId: string | null;
  lastIncomeCategoryId: string | null;
  lastCurrency: CurrencyCode;
}

export function getCurrentPeriodKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function getExpectedOccurrencesInMonth(frequency: RecurrenceFrequency): number {
  if (frequency === "semanal") return 4;
  if (frequency === "quincenal") return 2;
  return 1;
}

function mapRule(row: RecurringRuleRow) {
  return {
    id: row.id,
    categoryId: row.category_id,
    type: row.type,
    amount: Number(row.amount) || 0,
    currency: row.currency,
    description: row.description,
    frequency: row.frequency,
    dayOfMonth: Number(row.day_of_month) || 1,
    active: Boolean(row.active),
    lastAppliedPeriod: row.last_applied_period
  };
}

export async function listRecurringRules(userId: string) {
  const [rows] = await pool.query<RecurringRuleRow[]>(
    `SELECT * FROM recurring_rules
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY created_at DESC`,
    [userId]
  );
  return rows.map(mapRule);
}

export async function createRecurringRule(
  userId: string,
  input: {
    categoryId?: string | null;
    type: "gasto" | "ingreso";
    amount: number;
    currency: CurrencyCode;
    description: string;
    frequency: RecurrenceFrequency;
    dayOfMonth: number;
  }
) {
  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO recurring_rules
       (id, user_id, category_id, type, amount, currency, description, frequency, day_of_month, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      id,
      userId,
      input.categoryId ?? null,
      input.type,
      input.amount,
      input.currency,
      input.description.trim(),
      input.frequency,
      input.dayOfMonth
    ]
  );

  const [rows] = await pool.query<RecurringRuleRow[]>(
    "SELECT * FROM recurring_rules WHERE id = ? AND user_id = ? LIMIT 1",
    [id, userId]
  );
  return mapRule(rows[0]!);
}

export async function updateRecurringRule(
  userId: string,
  ruleId: string,
  input: {
    categoryId?: string | null;
    type?: "gasto" | "ingreso";
    amount?: number;
    currency?: CurrencyCode;
    description?: string;
    frequency?: RecurrenceFrequency;
    dayOfMonth?: number;
    active?: boolean;
  }
) {
  const [result] = await pool.query<ResultSetHeader>(
    `UPDATE recurring_rules
     SET category_id = CASE WHEN ? THEN ? ELSE category_id END,
         type = COALESCE(?, type),
         amount = COALESCE(?, amount),
         currency = COALESCE(?, currency),
         description = COALESCE(?, description),
         frequency = COALESCE(?, frequency),
         day_of_month = COALESCE(?, day_of_month),
         active = COALESCE(?, active)
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [
      input.categoryId !== undefined,
      input.categoryId ?? null,
      input.type ?? null,
      input.amount ?? null,
      input.currency ?? null,
      input.description ? input.description.trim() : null,
      input.frequency ?? null,
      input.dayOfMonth ?? null,
      input.active === undefined ? null : input.active ? 1 : 0,
      ruleId,
      userId
    ]
  );
  if (result.affectedRows === 0) return null;

  const [rows] = await pool.query<RecurringRuleRow[]>(
    "SELECT * FROM recurring_rules WHERE id = ? AND user_id = ? LIMIT 1",
    [ruleId, userId]
  );
  return rows[0] ? mapRule(rows[0]) : null;
}

export async function softDeleteRecurringRule(userId: string, ruleId: string): Promise<boolean> {
  const [result] = await pool.query<ResultSetHeader>(
    `UPDATE recurring_rules
     SET deleted_at = NOW()
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [ruleId, userId]
  );
  return result.affectedRows > 0;
}

export async function applyPendingRecurringRules(
  userId: string,
  options: { currency?: CurrencyCode; periodKey?: string }
) {
  const periodKey = options.periodKey ?? getCurrentPeriodKey();
  const conditions = ["user_id = ?", "active = 1", "deleted_at IS NULL"];
  const params: string[] = [userId];

  if (options.currency) {
    conditions.push("currency = ?");
    params.push(options.currency);
  }

  const [rules] = await pool.query<RecurringRuleRow[]>(
    `SELECT * FROM recurring_rules WHERE ${conditions.join(" AND ")}`,
    params
  );

  const createdTransactions = [];
  let appliedCount = 0;

  for (const rule of rules) {
    const appId = crypto.randomUUID();
    const [insertRes] = await pool.query<ResultSetHeader>(
      `INSERT IGNORE INTO recurring_rule_applications (id, rule_id, user_id, period_key)
       VALUES (?, ?, ?, ?)`,
      [appId, rule.id, userId, periodKey]
    );

    if (insertRes.affectedRows === 0) {
      continue;
    }

    const dayStr = String(Math.min(Math.max(rule.day_of_month || 1, 1), 28)).padStart(2, "0");
    const occurredAt = `${periodKey}-${dayStr}`;

    const tx = await createTransaction(userId, {
      categoryId: rule.category_id,
      type: rule.type,
      amount: Number(rule.amount),
      currency: rule.currency,
      description: rule.description,
      occurredAt
    });

    await pool.query(
      `UPDATE recurring_rule_applications SET transaction_id = ? WHERE id = ?`,
      [tx.id, appId]
    );
    await pool.query(
      `UPDATE recurring_rules SET last_applied_period = ? WHERE id = ? AND user_id = ?`,
      [periodKey, rule.id, userId]
    );

    createdTransactions.push(tx);
    appliedCount += 1;
  }

  const updatedRules = await listRecurringRules(userId);
  return { periodKey, appliedCount, createdTransactions, rules: updatedRules };
}

export async function getQuickCapturePrefs(
  userId: string,
  fallbackCurrency: CurrencyCode = "COP"
): Promise<QuickCapturePrefsDto> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT last_type, last_category_id, last_expense_category_id, last_income_category_id, last_currency
     FROM user_quick_capture_prefs WHERE user_id = ? LIMIT 1`,
    [userId]
  );

  const row = rows[0];
  if (!row) {
    return {
      lastType: "gasto",
      lastCategoryId: null,
      lastExpenseCategoryId: null,
      lastIncomeCategoryId: null,
      lastCurrency: fallbackCurrency
    };
  }

  return {
    lastType: row.last_type === "ingreso" ? "ingreso" : "gasto",
    lastCategoryId: row.last_category_id ?? null,
    lastExpenseCategoryId: row.last_expense_category_id ?? null,
    lastIncomeCategoryId: row.last_income_category_id ?? null,
    lastCurrency: row.last_currency === "USD" ? "USD" : "COP"
  };
}

export async function upsertQuickCapturePrefs(
  userId: string,
  prefs: QuickCapturePrefsDto
): Promise<QuickCapturePrefsDto> {
  await pool.query(
    `INSERT INTO user_quick_capture_prefs
       (user_id, last_type, last_category_id, last_expense_category_id, last_income_category_id, last_currency)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       last_type = VALUES(last_type),
       last_category_id = VALUES(last_category_id),
       last_expense_category_id = VALUES(last_expense_category_id),
       last_income_category_id = VALUES(last_income_category_id),
       last_currency = VALUES(last_currency)`,
    [
      userId,
      prefs.lastType,
      prefs.lastCategoryId,
      prefs.lastExpenseCategoryId,
      prefs.lastIncomeCategoryId,
      prefs.lastCurrency
    ]
  );
  return getQuickCapturePrefs(userId, prefs.lastCurrency);
}