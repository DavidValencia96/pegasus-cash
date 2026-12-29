import { Router } from "express";
import { env } from "../../config/env.js";
import { registerSchema, verifyEmailSchema, loginSchema } from "./auth.schema.js";
import { registerUser, verifyEmailOtp, loginUser } from "./auth.service.js";

export const authRouter = Router();

const isProd = env.NODE_ENV === "production";

authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }
  try {
    await registerUser(parsed.data);
    res.status(201).json({ ok: true, message: "Código OTP enviado al correo" });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "EMAIL_ALREADY_EXISTS") {
      res.status(409).json({ ok: false, error: "No se pudo completar el registro" });
      return;
    }
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

authRouter.post("/verify-email", async (req, res) => {
  const parsed = verifyEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }
  try {
    await verifyEmailOtp(parsed.data.email, parsed.data.code);
    res.json({ ok: true, message: "Correo verificado correctamente" });
  } catch {
    res.status(400).json({ ok: false, error: "Código inválido o expirado" });
  }
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Credenciales inválidas" });
    return;
  }
  try {
    const result = await loginUser({
      ...parsed.data,
      userAgent: req.get("user-agent") ?? "",
      ipAddress: req.ip ?? ""
    });

    res.cookie("access_token", result.accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      maxAge: 15 * 60 * 1000
    });
    res.cookie("refresh_token", result.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/api/auth/refresh",
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.json({ ok: true, user: result.user });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "EMAIL_NOT_VERIFIED") {
      res.status(403).json({ ok: false, error: "Debes verificar tu correo primero" });
      return;
    }
    res.status(401).json({ ok: false, error: "Correo o contraseña incorrectos" });
  }
});