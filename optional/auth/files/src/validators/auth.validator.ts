import { z } from "zod";
import { emailSchema, passwordSchema } from "./common.validator.js";

export const registerSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export type Credentials = z.infer<typeof registerSchema>;
