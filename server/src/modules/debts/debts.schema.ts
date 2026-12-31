import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
export const debtCurrencySchema = z.enum(["COP", "USD"]);

export const createDebtSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  creditor: z.string().trim().min(2).max(120),
  currency: debtCurrencySchema.default("COP"),
  totalAmount: z.number().positive().max(999999999.99),
  paidAmount: z.number().nonnegative().max(999999999.99).default(0),
  dueDate: z.string().regex(dateRegex, "Formato YYYY-MM-DD").nullable().optional(),
  termMonths: z.number().int().min(1).max(600).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional()
}).strict();

export const updateDebtSchema = createDebtSchema.partial().strict();

export const debtIdParamSchema = z.object({
  id: z.string().uuid()
}).strict();