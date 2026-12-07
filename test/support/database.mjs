import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export async function startTestDatabase() {
  const password = randomBytes(24).toString("hex");
  const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" }).trim();
  const container = docker(
    "run", "--rm", "--detach", "--publish", "127.0.0.1::5432",
    "--env", "POSTGRES_USER=starter_test",
    "--env", "POSTGRES_DB=starter_test",
    "--env", "POSTGRES_PASSWORD=" + password,
    "postgres:17",
  );
  const stop = () => docker("stop", "--time", "3", container);

  try {
    const port = /^127\.0\.0\.1:(\d+)$/.exec(docker("port", container, "5432/tcp"))?.[1];
    assert.ok(port, "Docker must assign a loopback port");
    Object.assign(process.env, {
      NODE_ENV: "test",
      DOTENV_CONFIG_PATH: resolve("test", "no-local-env"),
      DB_HOST: "127.0.0.1",
      DB_PORT: port,
      POSTGRES_USER: "starter_test",
      POSTGRES_PASSWORD: password,
      POSTGRES_DB: "starter_test",
      DB_SSL: "false",
    });

    for (let attempt = 0; attempt < 60; attempt++) {
      const result = spawnSync("docker", [
        "exec", container, "pg_isready", "-h", "127.0.0.1", "-U", "starter_test", "-d", "starter_test",
      ]);
      if (result.status === 0) {
        return stop;
      }
      await delay(500);
    }

    throw new Error("Disposable PostgreSQL did not start");
  } catch (error) {
    stop();
    throw error;
  }
}
