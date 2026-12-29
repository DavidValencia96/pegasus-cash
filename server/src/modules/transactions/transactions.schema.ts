import { z } from "zod";

export const createTransactionSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  type: z.enum(["gasto", "ingreso"]),
  amount: z.number().positive().max(999999999.99),
  description: z.string().trim().min(2).max(255),
  occurredAt: z.string().datetime().optional()
}).strict();

export const updateTransactionSchema = createTransactionSchema.partial().strict();

export const transactionIdParamSchema = z.object({
  id: z.string().uuid()
}).strict();

export const listTransactionsQuerySchema = z.object({
  type: z.enum(["gasto", "ingreso"]).optional(),
  categoryId: z.string().uuid().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0)
});