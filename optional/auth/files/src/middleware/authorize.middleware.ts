import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/AppError.js";
import type { User, UserRole } from "../types/user.js";

export function authorize(...allowedRoles: UserRole[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const user = res.locals.user as User | undefined;
    if (!user) {
      throw new AppError(401, "Authentication required");
    }
    if (!allowedRoles.includes(user.role)) {
      throw new AppError(403, "You do not have permission");
    }

    next();
  };
}
