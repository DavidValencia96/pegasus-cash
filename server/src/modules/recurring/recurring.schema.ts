import { z } from "zod";

export const currencySchema = z.enum(["COP", "USD"]);
export const frequencySchema = z.enum(["mensual", "quincenal", "semanal"]);

export const createRecurringRuleSchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional(),
    type: z.enum(["gasto", "ingreso"]),
    amount: z.coerce.number().positive().max(999999999.99),
    currency: currencySchema.default("COP"),
    description: z.string().trim().min(2).max(255),
    frequency: frequencySchema.default("mensual"),
    dayOfMonth: z.coerce.number().int().min(1).max(28).default(1)
  })
  .strict();

export const updateRecurringRuleSchema = z
  .object({
    categoryId: z.string().uuid().nullable().optional(),
    type: z.enum(["gasto", "ingreso"]).optional(),
    amount: z.coerce.number().positive().max(999999999.99).optional(),
    currency: currencySchema.optional(),
    description: z.string().trim().min(2).max(255).optional(),
    frequency: frequencySchema.optional(),
    dayOfMonth: z.coerce.number().int().min(1).max(28).optional(),
    active: z.boolean().optional()
  })
  .strict();

export const recurringIdParamSchema = z.object({ id: z.string().uuid() }).strict();

export const applyPendingSchema = z
  .object({
    currency: currencySchema.optional(),
    periodKey: z.string().regex(/^\d{4}-\d{2}$/).optional()
  })
  .strict();

export const quickCapturePrefsSchema = z
  .object({
    lastType: z.enum(["gasto", "ingreso"]),
    lastCategoryId: z.string().uuid().nullable(),
    lastExpenseCategoryId: z.string().uuid().nullable(),
    lastIncomeCategoryId: z.string().uuid().nullable(),
    lastCurrency: currencySchema
  })
  .strict();