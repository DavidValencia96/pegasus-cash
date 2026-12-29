import { Router, type Response } from "express";
import { z } from "zod";
import { requireAuth, type AuthenticatedRequest } from "../../middlewares/requireAuth.js";
import {
  getLoginHistoryByUserId,
  getProfileByUserId,
  updatePasswordByUserId,
  updateProfileByUserId,
} from "./profile.service.js";

export const profileRouter = Router();

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Mínimo 2 caracteres").max(120),
  whatsapp_phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[^\d]/g, ""))
    .refine((v) => v.length === 0 || (v.length >= 10 && v.length <= 15), {
      message: "Número de WhatsApp inválido",
    })
    .nullable()
    .optional(),
  currency: z.enum(["COP", "USD"]),
});

const updatePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Ingresa tu contraseña actual"),
    new_password: z
      .string()
      .min(8, "Mínimo 8 caracteres")
      .regex(/[A-Z]/, "Debe incluir al menos una mayúscula")
      .regex(/[0-9]/, "Debe incluir al menos un número"),
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Las contraseñas no coinciden",
    path: ["confirm_password"],
  });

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
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    });
  }

  try {
    const updated = await updateProfileByUserId(userId, {
      full_name: parsed.data.full_name,
      whatsapp_phone: parsed.data.whatsapp_phone || null,
      currency: parsed.data.currency,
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
      error: parsed.error.issues[0]?.message ?? "Datos de contraseña inválidos",
    });
  }

  try {
    const result = await updatePasswordByUserId(userId, {
      current_password: parsed.data.current_password,
      new_password: parsed.data.new_password,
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

  const limit = Number(req.query.limit) || 10;
  const offset = Number(req.query.offset) || 0;

  try {
    const history = await getLoginHistoryByUserId(userId, limit, offset);
    return res.json({ ok: true, data: history });
  } catch (err) {
    console.error("Error GET /api/profile/logins:", err);
    return res.status(500).json({ ok: false, error: "Error al cargar el historial de accesos" });
  }
});