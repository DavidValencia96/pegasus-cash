import type { NextFunction, Request, Response } from "express";

export function requireRole(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const role = (req as Request & { user?: { role?: string } }).user?.role;

    if (!role) {
      return res.status(401).json({ message: "No autenticado" });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(403).json({ message: "No tienes permisos para esta acción" });
    }

    return next();
  };
}