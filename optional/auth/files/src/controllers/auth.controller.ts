import type { Request, Response } from "express";
import { authEnv, cookieName, cookieOptions } from "../config/auth.js";
import { loginUser } from "../services/auth.service.js";
import { registerUser } from "../services/user.service.js";
import type { Credentials } from "../validators/auth.validator.js";

export async function register(_req: Request, res: Response): Promise<void> {
  const user = await registerUser(res.locals.body as Credentials);
  res.status(201).json({ data: user });
}

export async function login(_req: Request, res: Response): Promise<void> {
  const { token, user } = await loginUser(res.locals.body as Credentials);
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: authEnv.JWT_TTL_SECONDS * 1000 });
  res.json({ data: user });
}

export function me(_req: Request, res: Response): void {
  res.json({ data: res.locals.user });
}

export function logout(_req: Request, res: Response): void {
  res.clearCookie(cookieName, cookieOptions);
  res.json({ message: "Logged out" });
}

export function adminOnly(_req: Request, res: Response): void {
  res.json({ message: "Administrator access granted" });
}
