import { Router } from "express";
import { requireAuth, type AuthenticatedRequest } from "../../middlewares/requireAuth.js";
import {
  createCategorySchema,
  updateCategorySchema,
  categoryIdParamSchema
} from "./categories.schema.js";
import {
  listCategories,
  createCategory,
  updateCategory,
  softDeleteCategory
} from "./categories.service.js";

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

categoriesRouter.get("/", async (req: AuthenticatedRequest, res) => {
  try {
    const items = await listCategories(req.userId!);
    res.json({ ok: true, data: items });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

categoriesRouter.post("/", async (req: AuthenticatedRequest, res) => {
  const parsed = createCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }

  try {
    const created = await createCategory(req.userId!, parsed.data);
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    const mysqlCode = (err as { code?: string })?.code;
    if (mysqlCode === "ER_DUP_ENTRY") {
      res.status(409).json({ ok: false, error: "Ya existe una categoría con ese nombre y tipo" });
      return;
    }
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

categoriesRouter.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const paramParsed = categoryIdParamSchema.safeParse(req.params);
  const bodyParsed = updateCategorySchema.safeParse(req.body);
  if (!paramParsed.success || !bodyParsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }

  try {
    const updated = await updateCategory(req.userId!, paramParsed.data.id, bodyParsed.data);
    if (!updated) {
      res.status(404).json({ ok: false, error: "Categoría no encontrada" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    const mysqlCode = (err as { code?: string })?.code;
    if (mysqlCode === "ER_DUP_ENTRY") {
      res.status(409).json({ ok: false, error: "Ya existe una categoría con ese nombre y tipo" });
      return;
    }
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

categoriesRouter.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const paramParsed = categoryIdParamSchema.safeParse(req.params);
  if (!paramParsed.success) {
    res.status(400).json({ ok: false, error: "ID inválido" });
    return;
  }

  try {
    const deleted = await softDeleteCategory(req.userId!, paramParsed.data.id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: "Categoría no encontrada" });
      return;
    }
    res.json({ ok: true, data: { id: paramParsed.data.id }, message: "Categoría eliminada" });
  } catch {
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});