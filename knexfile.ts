import type { Knex } from "knex";
import { databaseConfig } from "./src/config/database.js";

const config: Knex.Config = {
  ...databaseConfig,
  migrations: {
    directory: "./src/database/migrations",
    extension: "ts",
    loadExtensions: [".ts"],
  },
  seeds: {
    directory: "./src/database/seeds",
    extension: "ts",
    loadExtensions: [".ts"],
  },
};

export default config;
