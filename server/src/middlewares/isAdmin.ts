import { Request, Response, NextFunction } from "express";

export const isAdmin = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const adminSecret = process.env.ADMIN_TOKEN || "admin-secret-token";

  if (
    authHeader === adminSecret ||
    authHeader === `Bearer ${adminSecret}` ||
    req.headers["x-admin-token"] === adminSecret
  ) {
    return next();
  }

  return res.status(403).json({ error: "Acesso negado. Apenas administradores." });
};
