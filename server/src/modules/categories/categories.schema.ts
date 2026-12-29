import { z } from "zod";

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;
const safeIconRegex = /^[a-z0-9-]+$/;

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  type: z.enum(["gasto", "ingreso", "deuda"]),
  icon: z.string().trim().min(1).max(40).regex(safeIconRegex).default("tag"),
  color: z.string().trim().regex(hexColorRegex).default("#0F766E"),
  monthlyLimit: z.number().nonnegative().max(999999999.99).nullable().optional()
}).strict();

export const updateCategorySchema = createCategorySchema.partial().strict();

export const categoryIdParamSchema = z.object({
  id: z.string().uuid()
}).strict();