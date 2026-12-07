import knex, { type Knex } from "knex";
import { readDatabaseEnv } from "./env.js";

const env = readDatabaseEnv();

export const databaseConfig: Knex.Config = {
  client: "pg",
  connection: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.POSTGRES_USER,
    database: env.POSTGRES_DB,
    password: env.POSTGRES_PASSWORD,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,
    connectionTimeoutMillis: 3000,
  },
  pool: { min: 0, max: 10 },
  acquireConnectionTimeout: 3000,
};

const db = knex(databaseConfig);
export default db;
