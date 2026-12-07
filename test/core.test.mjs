import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import express from "express";
import { z } from "zod";
import { startTestDatabase } from "./support/database.mjs";

test("Core application on disposable PostgreSQL", { timeout: 60_000 }, async () => {
  const stopDatabase = await startTestDatabase();
  let db;
  let server;

  try {
    Object.assign(process.env, {
      CORS_ALLOWED_ORIGINS: "https://client.example.test",
      TRUSTED_PROXY_IPS: "",
      API_RATE_LIMIT: "2",
      API_RATE_WINDOW_SECONDS: "60",
    });
    delete process.env.JWT_SECRET;
    const hasAuth = existsSync("src/config/auth.ts");
    if (hasAuth) {
      process.env.JWT_SECRET = randomBytes(32).toString("hex");
    }

    db = (await import("../dist/config/database.js")).default;
    await db.migrate.latest({
      directory: resolve(hasAuth ? "dist/database/migrations" : "src/database/migrations"),
      loadExtensions: [".js"],
    });
    assert.equal(await db.schema.hasTable("users"), hasAuth);

    const app = (await import("../dist/app.js")).default;
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port;
    const health = await fetch(url + "/api/health", { headers: { Origin: "https://client.example.test" } });
    assert.deepEqual(await health.json(), { status: "ok" });
    assert.equal(health.headers.get("access-control-allow-origin"), "https://client.example.test");
    assert.equal(health.headers.get("access-control-allow-credentials"), null);
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.equal(health.headers.get("x-powered-by"), null);

    const ready = await fetch(url + "/api/health/ready", {
      headers: { Origin: "https://unknown.example.test" },
    });
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: "ready" });
    assert.equal(ready.headers.get("access-control-allow-origin"), null);

    const missing = await fetch(url + "/api/unknown");
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: { message: "Route not found" } });
    const second = await fetch(url + (hasAuth ? "/api/unknown" : "/api/auth/me"));
    assert.equal(second.status, 404);
    await second.json();
    const limited = await fetch(url + "/api/unknown");
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.has("retry-after"));
    await limited.json();
  } finally {
    try {
      if (server) await new Promise((done) => server.close(done));
      await db?.destroy();
    } finally {
      stopDatabase();
    }
  }
});

test("Validation middleware and JSON error handling", async () => {
  const { validateBody, validateParams, validateQuery } = await import("../dist/middleware/validate.middleware.js");
  const { idParamSchema, paginationSchema } = await import("../dist/validators/common.validator.js");
  const { errorHandler } = await import("../dist/middleware/error.middleware.js");

  const app = express();
  app.use(express.json());
  app.post(
    "/example/:id",
    validateParams(idParamSchema),
    validateQuery(paginationSchema),
    validateBody(z.strictObject({ title: z.string().min(1) })),
    (_req, res) => res.json({ ...res.locals.params, ...res.locals.query, ...res.locals.body }),
  );
  app.get("/error", () => { throw new Error("private details"); });
  app.use(errorHandler);

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const post = (path, body) => fetch(url + path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body,
  });

  try {
    const valid = await post("/example/2?limit=5", '{"title":"Example"}');
    assert.deepEqual(await valid.json(), { id: 2, page: 1, limit: 5, title: "Example" });
    for (const [path, body] of [
      ["/example/0", '{"title":"Example"}'],
      ["/example/2?limit=0", '{"title":"Example"}'],
      ["/example/2", '{"title":""}'],
    ]) {
      const response = await post(path, body);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.message, "Validation failed");
    }
    const malformed = await post("/example/2", "{");
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error.message, "Invalid JSON");
    const unexpected = await fetch(url + "/error");
    assert.equal(unexpected.status, 500);
    assert.deepEqual(await unexpected.json(), { error: { message: "Internal server error" } });
  } finally {
    await new Promise((done) => server.close(done));
  }
});
