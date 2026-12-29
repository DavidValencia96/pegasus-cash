import type { Request } from "express";
import { pool } from "../../config/db.js";

export type LoginAuditStatus = "Exitoso" | "Fallido";

export function extractClientIp(req: Request, fallbackIp = ""): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || fallbackIp || "Desconocida";
}

function summarizeDevice(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  const os = ua.includes("android")
    ? "Android"
    : ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")
      ? "iOS"
      : ua.includes("mac")
        ? "macOS"
        : ua.includes("windows")
          ? "Windows"
          : "Otro SO";

  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("chrome/")
      ? "Chrome"
      : ua.includes("firefox/")
        ? "Firefox"
        : ua.includes("safari/") && !ua.includes("chrome/")
          ? "Safari"
          : "Navegador";

  return `${os} · ${browser}`;
}

export async function recordLoginAttempt(params: {
  userId: string;
  req: Request;
  status: LoginAuditStatus;
  location?: string | null;
}): Promise<void> {
  const userAgent = String(params.req.headers["user-agent"] ?? "").slice(0, 255) || null;
  const ipAddress = extractClientIp(params.req).slice(0, 64);
  const deviceInfo = userAgent ? summarizeDevice(userAgent).slice(0, 120) : null;
  const location = params.location ?? null;

  try {
    await pool.query(
      `INSERT INTO login_history (user_id, ip_address, user_agent, device_info, location, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [params.userId, ipAddress, userAgent, deviceInfo, location, params.status]
    );
  } catch (err) {
    console.error("No se pudo registrar login_history:", err);
  }
}