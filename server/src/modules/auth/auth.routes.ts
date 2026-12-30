import { Router, type CookieOptions, type Request, type Response, type NextFunction } from "express";
import { env } from "../../config/env.js";
import { requireAuth, type AuthenticatedRequest } from "../../middlewares/requireAuth.js";
import { extractClientIp, recordLoginAttempt } from "../profile/loginHistory.service.js";
import {
  registerSchema,
  verifyEmailSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema
} from "./auth.schema.js";
import {
  registerUser,
  verifyEmailOtp,
  loginUser,
  rotateRefreshToken,
  logoutSession,
  requestPasswordReset,
  resetPasswordWithOtp,
  getUserById
} from "./auth.service.js";

export const authRouter = Router();

const isProd = env.NODE_ENV === "production";
const sameSite: CookieOptions["sameSite"] = isProd ? "none" : "lax";

const allowedMutationOrigins = new Set(
  [
    env.CLIENT_URL,
    env.API_PUBLIC_URL,
    ...(env.CORS_ORIGINS ? env.CORS_ORIGINS.split(",") : []),
    ...(!isProd
      ? ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4000", "http://127.0.0.1:4000"]
      : [])
  ]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => {
      try {
        const u = new URL(v.trim());
        return `${u.protocol}//${u.host}`.toLowerCase();
      } catch {
        return null;
      }
    })
    .filter((v): v is string => Boolean(v))
);

function verifyMutationOrigin(req: Request, res: Response, next: NextFunction): void {
  const origin = req.get("origin");
  if (!origin) {
    next();
    return;
  }

  try {
    const u = new URL(origin.trim());
    const normalized = `${u.protocol}//${u.host}`.toLowerCase();
    if (!allowedMutationOrigins.has(normalized)) {
      res.status(403).json({ ok: false, error: "Origen no autorizado" });
      return;
    }
  } catch {
    res.status(403).json({ ok: false, error: "Origen inválido" });
    return;
  }

  next();
}

const accessCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite,
  path: "/",
  maxAge: 60 * 60 * 1000
};

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite,
  path: "/api/auth/refresh",
  maxAge: 7 * 24 * 60 * 60 * 1000
};

const clearAccessCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite,
  path: "/"
};

const clearRefreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite,
  path: "/api/auth/refresh"
};

authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.userId) {
    res.status(401).json({ ok: false, error: "No autenticado" });
    return;
  }

  try {
    const user = await getUserById(req.userId);
    if (!user) {
      res.status(401).json({ ok: false, error: "Usuario no encontrado" });
      return;
    }

    res.json({ ok: true, user });
  } catch (err) {
    console.error("ERROR en /me:", err);
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

authRouter.post("/register", verifyMutationOrigin, async (req, res) => {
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
    console.error("ERROR en /register:", err);
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

authRouter.post("/verify-email", verifyMutationOrigin, async (req, res) => {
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

authRouter.post("/login", verifyMutationOrigin, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Credenciales inválidas" });
    return;
  }

  const ipAddress = extractClientIp(req, req.ip ?? "");
  const userAgent = req.get("user-agent") ?? "";

  try {
    const result = await loginUser({
      ...parsed.data,
      userAgent,
      ipAddress,
      onAudit: async ({ userId, status }) => {
        await recordLoginAttempt({ userId, req, status });
      }
    });

    res.cookie("access_token", result.accessToken, accessCookieOptions);
    res.cookie("refresh_token", result.refreshToken, refreshCookieOptions);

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

authRouter.post("/refresh", verifyMutationOrigin, async (req, res) => {
  const token = req.cookies?.refresh_token as string | undefined;
  if (!token) {
    res.status(401).json({ ok: false, error: "Sesión expirada" });
    return;
  }
  try {
    const result = await rotateRefreshToken({
      refreshToken: token,
      userAgent: req.get("user-agent") ?? "",
      ipAddress: extractClientIp(req, req.ip ?? "")
    });

    res.cookie("access_token", result.accessToken, accessCookieOptions);
    res.cookie("refresh_token", result.refreshToken, refreshCookieOptions);

    res.json({ ok: true, user: result.user });
  } catch {
    res.clearCookie("access_token", clearAccessCookieOptions);
    res.clearCookie("refresh_token", clearRefreshCookieOptions);
    res.status(401).json({ ok: false, error: "Sesión inválida" });
  }
});

authRouter.post("/logout", verifyMutationOrigin, async (req, res) => {
  const token = req.cookies?.refresh_token as string | undefined;
  await logoutSession(token);
  res.clearCookie("access_token", clearAccessCookieOptions);
  res.clearCookie("refresh_token", clearRefreshCookieOptions);
  res.json({ ok: true, message: "Sesión cerrada" });
});

authRouter.post("/forgot-password", verifyMutationOrigin, async (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Correo inválido" });
    return;
  }
  try {
    await requestPasswordReset(parsed.data.email);
    res.json({ ok: true, message: "Si el correo existe, recibirás un código OTP" });
  } catch (err) {
    console.error("ERROR en /forgot-password:", err);
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  }
});

authRouter.post("/reset-password", verifyMutationOrigin, async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Datos inválidos" });
    return;
  }
  try {
    await resetPasswordWithOtp(parsed.data);
    res.clearCookie("access_token", clearAccessCookieOptions);
    res.clearCookie("refresh_token", clearRefreshCookieOptions);
    res.json({ ok: true, message: "Contraseña actualizada correctamente" });
  } catch {
    res.status(400).json({ ok: false, error: "Código inválido o expirado" });
  }
});