import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest } from "./requireAuth.js";

export function requireRole(...allowedRoles: Array<"user" | "admin">) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const role = req.user?.role ?? req.userRole;

    if (!role) {
      res.status(401).json({ ok: false, error: "No autenticado" });
      return;
    }

    if (!allowedRoles.includes(role)) {
      res.status(403).json({ ok: false, error: "No tienes permisos para esta acción" });
      return;
    }

    next();
  };
}