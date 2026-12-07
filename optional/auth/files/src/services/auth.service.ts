import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { authEnv, tokenAlgorithm } from "../config/auth.js";
import { AppError } from "../errors/AppError.js";
import type { Credentials } from "../validators/auth.validator.js";
import { findUserForLogin, hashPassword } from "./user.service.js";

let fallbackHash: Promise<string> | undefined;

export async function loginUser(credentials: Credentials) {
  const user = await findUserForLogin(credentials.email);
  let passwordHash: string;

  if (user) {
    passwordHash = user.password_hash;
  } else {
    fallbackHash ??= hashPassword(randomBytes(32).toString("hex"));
    passwordHash = await fallbackHash;
  }

  const matches = await argon2.verify(passwordHash, credentials.password);
  if (!user || !matches) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign({}, authEnv.JWT_SECRET, {
    algorithm: tokenAlgorithm,
    expiresIn: authEnv.JWT_TTL_SECONDS,
    subject: String(user.id),
  });
  const { password_hash, ...publicUser } = user;
  return { token, user: publicUser };
}
