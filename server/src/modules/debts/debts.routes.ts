import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthenticatedRequest } from "../../middlewares/requireAuth.js";
import {
  createDebtSchema,
  updateDebtSchema,
  debtIdParamSchema
} from "./debts.schema.js";
import {
  listDebts,
  createDebt,
  updateDebt,
  softDeleteDebt,
  listDebtPayments,
  recordDebtPayment
} from "./debts.service.js";

export const debtsRouter = Router();

const createDebtPaymentSchema = z
  .object({
    amount: z.coerce.number().positive().max(999999999.99),
    recordAsExpense: z.boolean().optional(),
    transactionId: z.string().uuid().nullable().optional(),
    note: z.string().trim().max(255).nullable().optional()
  })
  .strict();

debtsRouter.use(requireAuth);

debtsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  try {
    const items = await listDebts(req.userId!);
    res.json({ ok: true, data: items });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

debtsRouter.get("/:id/payments", async (req: AuthenticatedRequest, res) => {
  const paramParsed = debtIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    res.status(400).json({ ok: false, error: "ID inválido" });
    return;
  }

  try {
    const payments = await listDebtPayments(req.userId!, paramParsed.data.id);
    if (!payments) {
      res.status(404).json({ ok: false, error: "Deuda no encontrada" });
      return;
    }
    res.json({ ok: true, data: payments });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

debtsRouter.post("/:id/payments", async (req: AuthenticatedRequest, res) => {
  const paramParsed = debtIdParamSchema.safeParse(req.params);
  const bodyParsed = createDebtPaymentSchema.safeParse(req.body);
  if (!paramParsed.success || !bodyParsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }

  try {
    const result = await recordDebtPayment(req.userId!, paramParsed.data.id, bodyParsed.data);
    if (!result) {
      res.status(404).json({ ok: false, error: "Deuda no encontrada" });
      return;
    }
    res.status(201).json({ ok: true, data: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "INVALID_PAYMENT_AMOUNT") {
      res.status(400).json({ ok: false, error: "Monto de abono inválido" });
      return;
    }
    if (msg === "PAYMENT_EXCEEDS_PENDING") {
      res.status(400).json({ ok: false, error: "El abono supera el saldo pendiente" });
      return;
    }
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

debtsRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const parsed = createDebtSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }

  try {
    const created = await createDebt(req.userId!, parsed.data);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "PAID_EXCEEDS_TOTAL") {
      res.status(400).json({ ok: false, error: "El monto pagado no puede superar el total" });
      return;
    }
    if (msg === "CATEGORY_NOT_FOUND") {
      res.status(404).json({ ok: false, error: "Categoría no encontrada" });
      return;
    }
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

debtsRouter.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const paramParsed = debtIdParamSchema.safeParse(req.params);
  const bodyParsed = updateDebtSchema.safeParse(req.body);
  if (!paramParsed.success || !bodyParsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }

  try {
    const updated = await updateDebt(req.userId!, paramParsed.data.id, bodyParsed.data);
    if (!updated) {
      res.status(404).json({ ok: false, error: "Deuda no encontrada" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "PAID_EXCEEDS_TOTAL") {
      res.status(400).json({ ok: false, error: "El monto pagado no puede superar el total" });
      return;
    }
    if (msg === "CATEGORY_NOT_FOUND") {
      res.status(404).json({ ok: false, error: "Categoría no encontrada" });
      return;
    }
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

debtsRouter.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const paramParsed = debtIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    res.status(400).json({ ok: false, error: "ID inválido" });
    return;
  }

  try {
    const deleted = await softDeleteDebt(req.userId!, paramParsed.data.id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: "Deuda no encontrada" });
      return;
    }
    res.json({ ok: true, data: { id: paramParsed.data.id } });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});