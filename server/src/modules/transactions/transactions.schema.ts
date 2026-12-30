import { z } from "zod";

const occurredAtSchema = z
  .string()
  .refine(
    (val) => /^\d{4}-\d{2}-\d{2}$/.test(val) || !Number.isNaN(Date.parse(val)),
    { message: "Fecha inválida" }
  );

export const createTransactionSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  type: z.enum(["gasto", "ingreso"]),
  amount: z.coerce.number().positive().max(999999999.99),
  description: z.string().trim().min(2).max(255),
  occurredAt: occurredAtSchema.optional()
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