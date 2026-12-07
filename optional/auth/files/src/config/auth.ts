import type { CookieOptions } from "express";
import { z } from "zod";
import { env, flag, rateLimit, seconds, trustedOrigins } from "./env.js";

const schema = z.object({
  JWT_SECRET: z.string().min(32).refine((value) => value.trim() === value && /\S/.test(value)),
  JWT_TTL_SECONDS: seconds.prefault("900"),
  COOKIE_NAME: z.string().regex(/^[a-zA-Z0-9_-]+$/).default("starter_access_token"),
  COOKIE_SAME_SITE: z.enum(["lax", "strict"]).default("lax"),
  CSRF_TRUSTED_ORIGINS: trustedOrigins,
  REGISTRATION_ENABLED: flag.prefault("false"),
  LOGIN_RATE_LIMIT: rateLimit.prefault("5"),
  LOGIN_RATE_WINDOW_SECONDS: seconds.prefault("900"),
  LOGIN_ACCOUNT_RATE_LIMIT: rateLimit.prefault("3"),
  LOGIN_ACCOUNT_RATE_WINDOW_SECONDS: seconds.prefault("900"),
  REGISTER_RATE_LIMIT: rateLimit.prefault("5"),
  REGISTER_RATE_WINDOW_SECONDS: seconds.prefault("3600"),
});

const result = schema.safeParse(process.env);
if (!result.success) {
  const fields = Object.keys(z.flattenError(result.error).fieldErrors).join(", ");
  throw new Error(`Invalid authentication configuration: ${fields}`);
}

export const authEnv = result.data;
export const tokenAlgorithm = "HS256";
export const cookieName = env.NODE_ENV === "production"
  ? `__Host-${authEnv.COOKIE_NAME}`
  : authEnv.COOKIE_NAME;

export const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: authEnv.COOKIE_SAME_SITE,
  path: "/",
};
