import type { NextFunction, Request, Response } from "express";
import { authEnv } from "../config/auth.js";
import { AppError } from "../errors/AppError.js";

export function protectCsrf(req: Request, _res: Response, next: NextFunction): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }

  if (req.get("X-CSRF-Protection") !== "1") {
    throw new AppError(403, "X-CSRF-Protection header is required");
  }

  const origin = req.get("Origin");
  const referer = req.get("Referer");
  if (origin !== undefined || referer !== undefined) {
    const requestOrigin = origin ?? URL.parse(referer ?? "")?.origin;
    if (!requestOrigin || !authEnv.CSRF_TRUSTED_ORIGINS.includes(requestOrigin)) {
      throw new AppError(403, "Request origin is not trusted");
    }
  }

  next();
}
