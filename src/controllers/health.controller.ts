import type { Request, Response } from "express";
import { AppError } from "../errors/AppError.js";
import { checkDatabase } from "../services/health.service.js";

export function health(_req: Request, res: Response): void {
  res.json({ status: "ok" });
}

export async function readiness(_req: Request, res: Response): Promise<void> {
  try {
    await checkDatabase();
  } catch {
    throw new AppError(503, "Service is not ready");
  }

  res.json({ status: "ready" });
}
