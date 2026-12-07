import argon2 from "argon2";
import type { Knex } from "knex";
import db from "../config/database.js";
import { AppError } from "../errors/AppError.js";
import type { User, UserRole } from "../types/user.js";
import type { Credentials } from "../validators/auth.validator.js";

const publicColumns: (keyof User)[] = ["id", "email", "role", "created_at", "updated_at"];

export interface UserWithPassword extends User {
  password_hash: string;
}

export async function findUserById(id: number): Promise<User | undefined> {
  return db<User>("users").where({ id }).first(publicColumns);
}

export async function findUserForLogin(email: string): Promise<UserWithPassword | undefined> {
  return db<UserWithPassword>("users").where({ email }).first([...publicColumns, "password_hash"]);
}

export async function registerUser(credentials: Credentials): Promise<User> {
  const passwordHash = await hashPassword(credentials.password);
  return insertUser(db, credentials.email, passwordHash, "user");
}

export async function bootstrapAdmin(credentials: Credentials): Promise<void> {
  const passwordHash = await hashPassword(credentials.password);
  await db.transaction(async (transaction) => {
    await transaction.raw("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE");
    const admin = await transaction("users").where({ role: "admin" }).first("id");
    if (admin) {
      throw new AppError(409, "An administrator already exists");
    }

    await insertUser(transaction, credentials.email, passwordHash, "admin");
  });
}

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

async function insertUser(connection: Knex, email: string, passwordHash: string, role: UserRole): Promise<User> {
  const [user] = await connection("users")
    .insert({ email, password_hash: passwordHash, role })
    .returning<User[]>(publicColumns);

  return user;
}
