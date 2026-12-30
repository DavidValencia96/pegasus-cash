import type { Request } from "express";

export function getClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  let raw = "";

  if (typeof forwarded === "string" && forwarded.length > 0) {
    raw = forwarded.split(",")[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    raw = forwarded[0].split(",")[0].trim();
  } else {
    raw = req.ip || req.socket.remoteAddress || "Desconocida";
  }

  return raw.startsWith("::ffff:") ? raw.slice(7) : raw;
}

export function parseDeviceInfo(userAgent: string): { deviceInfo: string; browser: string } {
  const ua = userAgent.toLowerCase();
  const deviceInfo = ua.includes("android")
    ? "Android"
    : ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")
      ? "iOS"
      : ua.includes("mac")
        ? "macOS"
        : ua.includes("windows")
          ? "PC Windows"
          : "Navegador";

  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("chrome/")
      ? "Chrome"
      : ua.includes("firefox/")
        ? "Firefox"
        : ua.includes("safari/") && !ua.includes("chrome/")
          ? "Safari"
          : "Desconocido";

  return { deviceInfo, browser };
}