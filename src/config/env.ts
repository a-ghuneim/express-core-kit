import "dotenv/config";
import { isIP } from "node:net";
import { z } from "zod";

const port = z.coerce.number().int().min(1).max(65535);
export const flag = z.enum(["true", "false"]).transform((value) => value === "true");
export const seconds = z.coerce.number().int().min(1).max(86400);
export const rateLimit = z.coerce.number().int().min(1).max(100000);

function splitList(value: string): string[] {
  return value.split(",").map((entry) => entry.trim()).filter(Boolean);
}

function isOrigin(value: string): boolean {
  const url = URL.parse(value);
  return Boolean(url && ["http:", "https:"].includes(url.protocol) && url.origin === value);
}

export const trustedOrigins = z.string().default("").transform(splitList)
  .refine((origins) => origins.every(isOrigin));

const databaseSchema = z.object({
  DB_HOST: z.string().trim().min(1),
  DB_PORT: port,
  POSTGRES_USER: z.string().trim().min(1),
  POSTGRES_DB: z.string().trim().min(1),
  POSTGRES_PASSWORD: z.string().min(1),
  DB_SSL: flag.prefault("false"),
});

const appSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: port.prefault("3001"),
  CORS_ALLOWED_ORIGINS: trustedOrigins,
  TRUSTED_PROXY_IPS: z.string().default("").transform(splitList)
    .refine((ips) => ips.every((ip) => isIP(ip) !== 0)),
  API_RATE_LIMIT: rateLimit.prefault("120"),
  API_RATE_WINDOW_SECONDS: seconds.prefault("60"),
});

export function readDatabaseEnv() {
  const result = databaseSchema.safeParse(process.env);
  if (!result.success) {
    const fields = Object.keys(z.flattenError(result.error).fieldErrors).join(", ");
    throw new Error(`Invalid database configuration: ${fields}`);
  }
  return result.data;
}

function readAppEnv() {
  const result = appSchema.safeParse(process.env);
  if (!result.success) {
    const fields = Object.keys(z.flattenError(result.error).fieldErrors).join(", ");
    throw new Error(`Invalid application configuration: ${fields}`);
  }
  return result.data;
}

export const env = readAppEnv();
