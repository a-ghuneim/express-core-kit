import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/AppError.js";

function publicError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (typeof error === "object" && error !== null) {
    const type = "type" in error ? error.type : undefined;
    const code = "code" in error ? error.code : undefined;
    if (type === "entity.parse.failed") return new AppError(400, "Invalid JSON");
    if (type === "entity.too.large") return new AppError(413, "Request body is too large");
    if (type === "encoding.unsupported" || type === "charset.unsupported") {
      return new AppError(415, "Unsupported request encoding");
    }
    if (code === "23505") return new AppError(409, "A record already exists");
    if (code === "23503") return new AppError(409, "A record relationship prevents this operation");
  }

  console.error("Unexpected request error");
  return new AppError(500, "Internal server error");
}

export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  const { statusCode, message, details } = publicError(error);
  res.status(statusCode).json({ error: { message, details } });
}
