import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { RowDataPacket } from "mysql2";
import { pool } from "../config/db.js";
import { env } from "../config/env.js";

export interface AuthenticatedRequest extends Request {
  userId?: string;
  userRole?: "user" | "admin";
  sessionId?: string;
  user?: {
    id: string;
    role: "user" | "admin";
  };
}

interface AccessTokenPayload {
  sub?: unknown;
  role?: unknown;
  sid?: unknown;
}

interface ActiveSessionRow extends RowDataPacket {
  id: string;
  user_id: string;
  last_seen_at: Date;
  expires_at: Date;
  revoked_at: Date | null;
}

const IDLE_SESSION_TIMEOUT_MS = 24 * 60 * 60 * 1000;
const TOUCH_THROTTLE_MS = 60 * 1000;

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.access_token as string | undefined;
  if (!token) {
    res.status(401).json({ ok: false, error: "No autenticado" });
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"]
    }) as AccessTokenPayload;

    if (
      typeof payload.sub !== "string" ||
      (payload.role !== "user" && payload.role !== "admin") ||
      typeof payload.sid !== "string" ||
      !payload.sid
    ) {
      res.status(401).json({ ok: false, error: "Sesión inválida" });
      return;
    }

    const [rows] = await pool.query<ActiveSessionRow[]>(
      `SELECT id, user_id, last_seen_at, expires_at, revoked_at
       FROM sessions
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
      [payload.sid, payload.sub]
    );

    const session = rows[0];
    if (!session || session.revoked_at !== null || new Date(session.expires_at) <= new Date()) {
      res.status(401).json({ ok: false, error: "Sesión revocada o expirada" });
      return;
    }

    const lastSeenMs = new Date(session.last_seen_at).getTime();
    if (Date.now() - lastSeenMs > IDLE_SESSION_TIMEOUT_MS) {
      await pool.query("UPDATE sessions SET revoked_at = NOW() WHERE id = ?", [session.id]);
      res.status(401).json({ ok: false, error: "Sesión expirada por inactividad" });
      return;
    }

    if (Date.now() - lastSeenMs >= TOUCH_THROTTLE_MS) {
      await pool.query("UPDATE sessions SET last_seen_at = NOW() WHERE id = ?", [session.id]);
    }

    req.userId = payload.sub;
    req.userRole = payload.role;
    req.sessionId = payload.sid;
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    res.status(401).json({ ok: false, error: "Sesión expirada o inválida" });
  }
}