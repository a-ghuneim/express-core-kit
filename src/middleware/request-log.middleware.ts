import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";

export function logRequest(req: Request, res: Response, next: NextFunction): void {
  if (env.NODE_ENV !== "test") {
    const started = performance.now();
    res.once("finish", () => {
      const duration = Math.round(performance.now() - started);
      console.info(`${req.method} ${res.statusCode} ${duration}ms`);
    });
  }

  next();
}
