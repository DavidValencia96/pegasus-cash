import { Router } from "express";
import { requireAuth, type AuthenticatedRequest } from "../../middlewares/requireAuth.js";
import {
  createTransactionSchema,
  updateTransactionSchema,
  transactionIdParamSchema,
  listTransactionsQuerySchema
} from "./transactions.schema.js";
import {
  listTransactions,
  createTransaction,
  updateTransaction,
  softDeleteTransaction
} from "./transactions.service.js";

export const transactionsRouter = Router();

transactionsRouter.use(requireAuth);

transactionsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const parsed = listTransactionsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Filtros inválidos" });
    return;
  }

  try {
    const items = await listTransactions(req.userId!, parsed.data);
    res.json({ ok: true, data: items });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

transactionsRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const parsed = createTransactionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }

  try {
    const created = await createTransaction(req.userId!, parsed.data);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    if (err instanceof Error && err.message === "CATEGORY_NOT_FOUND") {
      res.status(404).json({ ok: false, error: "Categoría no encontrada" });
      return;
    }
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

transactionsRouter.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const paramParsed = transactionIdParamSchema.safeParse(req.params);
  const bodyParsed = updateTransactionSchema.safeParse(req.body);
  if (!paramParsed.success || !bodyParsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }

  try {
    const updated = await updateTransaction(req.userId!, paramParsed.data.id, bodyParsed.data);
    if (!updated) {
      res.status(404).json({ ok: false, error: "Transacción no encontrada" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "CATEGORY_NOT_FOUND") {
      res.status(404).json({ ok: false, error: "Categoría no encontrada" });
      return;
    }
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

transactionsRouter.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const paramParsed = transactionIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    res.status(400).json({ ok: false, error: "ID inválido" });
    return;
  }

  try {
    const deleted = await softDeleteTransaction(req.userId!, paramParsed.data.id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: "Transacción no encontrada" });
      return;
    }
    res.json({ ok: true, data: { id: paramParsed.data.id } });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});