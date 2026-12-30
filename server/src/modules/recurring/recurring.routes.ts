import { Router } from "express";
import { requireAuth, type AuthenticatedRequest } from "../../middlewares/requireAuth.js";
import {
  applyPendingSchema,
  createRecurringRuleSchema,
  quickCapturePrefsSchema,
  recurringIdParamSchema,
  updateRecurringRuleSchema
} from "./recurring.schema.js";
import {
  applyPendingRecurringRules,
  createRecurringRule,
  getQuickCapturePrefs,
  listRecurringRules,
  softDeleteRecurringRule,
  updateRecurringRule,
  upsertQuickCapturePrefs
} from "./recurring.service.js";

export const recurringRouter = Router();

recurringRouter.use(requireAuth);

recurringRouter.get("/rules", async (req: AuthenticatedRequest, res) => {
  try {
    const rules = await listRecurringRules(req.userId!);
    res.json({ ok: true, data: rules });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

recurringRouter.post("/rules", async (req: AuthenticatedRequest, res) => {
  const parsed = createRecurringRuleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }
  try {
    const created = await createRecurringRule(req.userId!, {
      ...parsed.data,
      categoryId: parsed.data.categoryId ?? null
    });
    res.status(201).json({ ok: true, data: created });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

recurringRouter.patch("/rules/:id", async (req: AuthenticatedRequest, res) => {
  const paramParsed = recurringIdParamSchema.safeParse(req.params);
  const bodyParsed = updateRecurringRuleSchema.safeParse(req.body);
  if (!paramParsed.success || !bodyParsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }
  try {
    const updated = await updateRecurringRule(req.userId!, paramParsed.data.id, bodyParsed.data);
    if (!updated) {
      res.status(404).json({ ok: false, error: "Regla no encontrada" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

recurringRouter.delete("/rules/:id", async (req: AuthenticatedRequest, res) => {
  const paramParsed = recurringIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    res.status(400).json({ ok: false, error: "ID inválido" });
    return;
  }
  try {
    const deleted = await softDeleteRecurringRule(req.userId!, paramParsed.data.id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: "Regla no encontrada" });
      return;
    }
    res.json({ ok: true, data: { id: paramParsed.data.id } });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

recurringRouter.post("/rules/apply-pending", async (req: AuthenticatedRequest, res) => {
  const parsed = applyPendingSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Parámetros inválidos" });
    return;
  }
  try {
    const result = await applyPendingRecurringRules(req.userId!, parsed.data);
    res.json({ ok: true, data: result });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

recurringRouter.get("/prefs", async (req: AuthenticatedRequest, res) => {
  try {
    const prefs = await getQuickCapturePrefs(req.userId!);
    res.json({ ok: true, data: prefs });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

recurringRouter.put("/prefs", async (req: AuthenticatedRequest, res) => {
  const parsed = quickCapturePrefsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Preferencias inválidas" });
    return;
  }
  try {
    const saved = await upsertQuickCapturePrefs(req.userId!, parsed.data);
    res.json({ ok: true, data: saved });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});