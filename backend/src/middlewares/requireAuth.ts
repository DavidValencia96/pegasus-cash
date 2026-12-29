import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export interface AuthenticatedRequest extends Request {
  userId?: string;
  userRole?: "user" | "admin";
}

interface AccessTokenPayload {
  sub?: unknown;
  role?: unknown;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = req.cookies?.access_token as string | undefined;
  if (!token) {
    res.status(401).json({ ok: false, error: "No autenticado" });
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    if (typeof payload.sub !== "string" || (payload.role !== "user" && payload.role !== "admin")) {
      res.status(401).json({ ok: false, error: "Sesión inválida" });
      return;
    }

    req.userId = payload.sub;
    req.userRole = payload.role;
    next();
  } catch {
    res.status(401).json({ ok: false, error: "Sesión expirada o inválida" });
  }
}