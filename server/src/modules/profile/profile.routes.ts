import { Router, type Response } from "express";
import { requireAuth, type AuthenticatedRequest } from "../../middlewares/requireAuth.js";
import {
  getLoginHistoryByUserId,
  getProfileByUserId,
  updatePasswordByUserId,
  updateProfileByUserId
} from "./profile.service.js";
import { updatePasswordSchema, updateProfileSchema } from "./profile.schema.js";

export const profileRouter = Router();

function getAuthUserId(req: AuthenticatedRequest, res: Response): string | null {
  if (!req.userId) {
    res.status(401).json({ ok: false, error: "No autenticado" });
    return null;
  }
  return req.userId;
}

profileRouter.get("/", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUserId(req, res);
  if (!userId) return;

  try {
    const profile = await getProfileByUserId(userId);
    if (!profile) {
      return res.status(404).json({ ok: false, error: "Usuario no encontrado" });
    }
    return res.json({ ok: true, data: profile });
  } catch (err) {
    console.error("Error GET /api/profile:", err);
    return res.status(500).json({ ok: false, error: "Error al cargar el perfil" });
  }
});

profileRouter.put("/", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUserId(req, res);
  if (!userId) return;

  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos"
    });
  }

  try {
    const updated = await updateProfileByUserId(userId, {
      full_name: parsed.data.full_name,
      whatsapp_phone: parsed.data.whatsapp_phone || null,
      currency: parsed.data.currency
    });

    if (!updated) {
      return res.status(404).json({ ok: false, error: "Usuario no encontrado" });
    }

    return res.json({ ok: true, data: updated });
  } catch (err) {
    console.error("Error PUT /api/profile:", err);
    return res.status(500).json({ ok: false, error: "No se pudo actualizar el perfil" });
  }
});

profileRouter.put("/password", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUserId(req, res);
  if (!userId) return;

  const parsed = updatePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Datos de contraseña inválidos"
    });
  }

  try {
    const result = await updatePasswordByUserId(userId, {
      current_password: parsed.data.current_password,
      new_password: parsed.data.new_password
    });

    if (!result.ok) {
      return res
        .status(result.status ?? 400)
        .json({ ok: false, error: result.error ?? "No se pudo actualizar la contraseña" });
    }

    return res.json({ ok: true, message: "Contraseña actualizada" });
  } catch (err) {
    console.error("Error PUT /api/profile/password:", err);
    return res.status(500).json({ ok: false, error: "Error al cambiar la contraseña" });
  }
});

profileRouter.get("/logins", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = getAuthUserId(req, res);
  if (!userId) return;

  const rawLimit = Number(req.query.limit);
  const rawOffset = Number(req.query.offset);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50) : 10;
  const offset = Number.isFinite(rawOffset) ? Math.max(Math.trunc(rawOffset), 0) : 0;

  try {
    const history = await getLoginHistoryByUserId(userId, limit, offset);
    return res.json({ ok: true, data: history });
  } catch (err) {
    console.error("Error GET /api/profile/logins:", err);
    return res.status(500).json({ ok: false, error: "Error al cargar el historial de accesos" });
  }
});