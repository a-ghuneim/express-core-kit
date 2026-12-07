import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { authEnv, cookieName, tokenAlgorithm } from "../config/auth.js";
import { AppError } from "../errors/AppError.js";
import { findUserById } from "../services/user.service.js";
import { databaseIdSchema } from "../validators/common.validator.js";

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token: unknown = req.cookies?.[cookieName];
  if (typeof token !== "string" || !token) {
    throw new AppError(401, "Authentication required");
  }

  let claims: string | jwt.JwtPayload;
  try {
    claims = jwt.verify(token, authEnv.JWT_SECRET, { algorithms: [tokenAlgorithm] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AppError(401, "Invalid or expired authentication token");
    }
    throw error;
  }

  if (typeof claims === "string" || !Number.isSafeInteger(claims.exp) ||
      typeof claims.sub !== "string" || !/^[1-9]\d*$/.test(claims.sub)) {
    throw new AppError(401, "Invalid authentication token");
  }

  const userId = databaseIdSchema.safeParse(Number(claims.sub));
  if (!userId.success) {
    throw new AppError(401, "Invalid authentication token");
  }

  const user = await findUserById(userId.data);
  if (!user) {
    throw new AppError(401, "Account no longer exists");
  }

  res.locals.user = user;
  next();
}
