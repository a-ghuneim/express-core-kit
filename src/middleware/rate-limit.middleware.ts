import { rateLimit, type Options } from "express-rate-limit";
import { env } from "../config/env.js";
import { AppError } from "../errors/AppError.js";

export function createLimiter(
  identifier: string,
  limit: number,
  windowSeconds: number,
  options?: Partial<Pick<Options, "keyGenerator" | "skipSuccessfulRequests">>,
) {
  return rateLimit({
    identifier,
    limit,
    windowMs: windowSeconds * 1000,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...options,
    handler: (_req, _res, next) => {
      next(new AppError(429, "Too many requests. Try again later."));
    },
  });
}

export const apiLimiter = createLimiter("api", env.API_RATE_LIMIT, env.API_RATE_WINDOW_SECONDS);
