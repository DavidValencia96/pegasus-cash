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

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function formatCsvDay(value: unknown): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = value instanceof Date ? value : new Date(String(value ?? ""));
  if (Number.isNaN(date.getTime())) return String(value ?? "");

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

transactionsRouter.get("/export", async (req: AuthenticatedRequest, res) => {
  const format = req.query.format === "json" ? "json" : "csv";
  const parsed = listTransactionsQuerySchema.safeParse({
    ...req.query,
    limit: 100,
    offset: 0
  });
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Filtros inválidos" });
    return;
  }

  try {
    const items = await listTransactions(req.userId!, parsed.data);
    if (format === "json") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="pegasus-transactions.json"');
      res.json({
        ok: true,
        exportedAt: new Date().toISOString(),
        count: items.length,
        data: items
      });
      return;
    }

    const headers = [
      "id",
      "occurred_at",
      "type",
      "amount",
      "currency",
      "category_name",
      "description",
      "origin"
    ];
    const rows = items.map((tx) =>
      [
        tx.id,
        formatCsvDay(tx.occurred_at),
        tx.type,
        tx.amount,
        tx.currency,
        tx.category_name ?? "",
        tx.description,
        tx.origin
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    const csv = `\uFEFF${[headers.join(","), ...rows].join("\r\n")}`;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="pegasus-transactions.csv"');
    res.send(csv);
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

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