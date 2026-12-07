import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../errors/AppError.js";

function validateInput(schema: z.ZodType, input: unknown): unknown {
  const result = schema.safeParse(input);
  if (!result.success) {
    const errors = z.flattenError(result.error);
    throw new AppError(400, "Validation failed", {
      ...errors.fieldErrors,
      ...(errors.formErrors.length ? { form: errors.formErrors } : {}),
    });
  }

  return result.data;
}

export function validateBody(schema: z.ZodType) {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.locals.body = validateInput(schema, req.body);
    next();
  };
}

export function validateParams(schema: z.ZodType) {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.locals.params = validateInput(schema, req.params);
    next();
  };
}

export function validateQuery(schema: z.ZodType) {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.locals.query = validateInput(schema, req.query);
    next();
  };
}
