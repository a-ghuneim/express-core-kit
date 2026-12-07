import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { startTestDatabase } from "./support/database.mjs";
import { test } from "node:test";
import jwt from "jsonwebtoken";

const admin = { email: "admin@example.test", password: "integration-fixture-password" };
const regularUser = { email: "user@example.test", password: "integration-regular-password" };
const origin = "http://localhost:3001";

test("Starter API against disposable PostgreSQL", { timeout: 120_000 }, async (t) => {
  const stopDatabase = await startTestDatabase();
  const jwtSecret = randomBytes(32).toString("hex");
  let db;
  let server;

  try {
    Object.assign(process.env, {
      JWT_SECRET: jwtSecret,
      JWT_TTL_SECONDS: "900",
      COOKIE_NAME: "starter_test_token",
      COOKIE_SAME_SITE: "lax",
      CSRF_TRUSTED_ORIGINS: origin,
      TRUSTED_PROXY_IPS: "127.0.0.1",
      REGISTRATION_ENABLED: "true",
      API_RATE_LIMIT: "100",
      API_RATE_WINDOW_SECONDS: "60",
      LOGIN_RATE_LIMIT: "4",
      LOGIN_RATE_WINDOW_SECONDS: "60",
      LOGIN_ACCOUNT_RATE_LIMIT: "2",
      LOGIN_ACCOUNT_RATE_WINDOW_SECONDS: "60",
      REGISTER_RATE_LIMIT: "3",
      REGISTER_RATE_WINDOW_SECONDS: "60",
      BOOTSTRAP_ADMIN_EMAIL: admin.email,
      BOOTSTRAP_ADMIN_PASSWORD: admin.password,
    });

    db = (await import("../dist/config/database.js")).default;
    await db.migrate.latest({
      directory: resolve("dist/database/migrations"),
      loadExtensions: [".js"],
    });

    const app = (await import("../dist/app.js")).default;
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const baseUrl = "http://127.0.0.1:" + server.address().port;

    async function request(path, status, options = {}) {
      const {
        method = "GET", cookie, body, csrf = true, headers = {}, base = baseUrl,
      } = options;
      const response = await fetch(base + path, {
        method,
        headers: {
          ...(method !== "GET" && csrf ? { "X-CSRF-Protection": "1" } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();
      assert.equal(response.status, status, method + " " + path + ": " + JSON.stringify(data));
      return { data, headers: response.headers };
    }

    async function login(body) {
      const response = await request("/api/auth/login", 200, { method: "POST", body });
      const setCookie = response.headers.get("set-cookie");
      assert.match(setCookie, /HttpOnly/);
      assert.match(setCookie, /SameSite=Lax/);
      assert.match(setCookie, /Max-Age=900/);
      assert.equal("password_hash" in response.data.data, false);
      return setCookie.split(";")[0];
    }

    let adminCookie;
    let userCookie;
    await t.test("health, readiness, and one-time administrator bootstrap", async () => {
      assert.deepEqual((await request("/api/health", 200)).data, { status: "ok" });
      assert.deepEqual((await request("/api/health/ready", 200)).data, { status: "ready" });
      assert.equal(await db("users").first(), undefined);
      const args = ["dist/database/bootstrap-admin.js"];
      const first = spawnSync(process.execPath, args, { encoding: "utf8" });
      assert.equal(first.status, 0, first.stderr);
      const second = spawnSync(process.execPath, args, { encoding: "utf8" });
      assert.equal(second.status, 1);
      assert.match(second.stderr, /already exists/);
      const user = await db("users").where({ email: admin.email }).first();
      assert.equal(user.role, "admin");
      assert.match(user.password_hash, /^\$argon2id\$/);
    });

    await t.test("CSRF, strict input, duplicate email, and registration limit", async () => {
      const options = { method: "POST", body: regularUser };
      await request("/api/auth/login", 403, { ...options, csrf: false });
      await request("/api/auth/register", 403, { ...options, headers: { Origin: "https://untrusted.test" } });
      await request("/api/auth/register", 400, { ...options, body: { ...regularUser, role: "admin" } });
      const created = await request("/api/auth/register", 201, { ...options, headers: { Origin: origin } });
      assert.equal(created.data.data.role, "user");
      assert.equal("password_hash" in created.data.data, false);
      await request("/api/auth/register", 409, {
        ...options, body: { ...regularUser, email: regularUser.email.toUpperCase() },
      });
      const limited = await request("/api/auth/register", 429, options);
      assert.ok(limited.headers.has("retry-after"));
    });

    await t.test("login, protected routes, JWT verification, and logout", async () => {
      const credentials = { method: "POST", body: { ...admin, password: "incorrect" } };
      const wrong = await request("/api/auth/login", 401, credentials);
      const unknown = await request("/api/auth/login", 401, {
        ...credentials, body: { ...credentials.body, email: "unknown@example.test" },
      });
      assert.deepEqual(wrong.data, unknown.data);

      adminCookie = await login(admin);
      userCookie = await login(regularUser);
      await request("/api/auth/login", 429, { method: "POST", body: admin });
      await request("/api/auth/me", 401);
      await request("/api/auth/admin", 401);
      await request("/api/auth/admin", 403, { cookie: userCookie });
      await request("/api/auth/admin", 200, { cookie: adminCookie });
      const me = await request("/api/auth/me", 200, { cookie: userCookie });
      assert.equal(me.data.data.email, regularUser.email);
      assert.equal("password_hash" in me.data.data, false);

      const jwtOptions = { subject: String(me.data.data.id) };
      const invalidTokens = [
        "invalid",
        jwt.sign({}, jwtSecret, { ...jwtOptions, expiresIn: -1 }),
        jwt.sign({}, jwtSecret, { ...jwtOptions, expiresIn: 60, algorithm: "HS384" }),
        jwt.sign({}, jwtSecret, jwtOptions),
        jwt.sign({}, "another-signing-key", { ...jwtOptions, expiresIn: 60 }),
      ];
      for (const token of invalidTokens) {
        await request("/api/auth/me", 401, { cookie: "starter_test_token=" + token });
      }

      await request("/api/auth/logout", 403, { method: "POST", cookie: userCookie, csrf: false });
      const out = await request("/api/auth/logout", 200, { method: "POST", cookie: userCookie });
      assert.match(out.headers.get("set-cookie"), /^starter_test_token=;/);
      assert.match(out.headers.get("set-cookie"), /Path=\//);
      await request("/api/auth/me", 401);
      await db("users").where({ email: regularUser.email }).del();
      await request("/api/auth/me", 401, { cookie: userCookie });
    });

    await t.test("email variants share a limit on one network without locking other networks", async () => {
      const options = {
        method: "POST",
        headers: { "X-Forwarded-For": "192.0.2.1" },
      };
      const invalid = { ...admin, password: "incorrect" };
      await request("/api/auth/login", 401, { ...options, body: invalid });
      await request("/api/auth/login", 401, {
        ...options, body: { ...invalid, email: " " + admin.email.toUpperCase() + " " },
      });
      const limited = await request("/api/auth/login", 429, { ...options, body: admin });
      assert.ok(limited.headers.has("retry-after"));
      await request("/api/auth/login", 200, {
        ...options, body: admin, headers: { "X-Forwarded-For": "192.0.2.2" },
      });
    });

    await t.test("production cookie, registration off by default, and API limit", async () => {
      const productionEnv = { ...process.env, NODE_ENV: "production", API_RATE_LIMIT: "2" };
      delete productionEnv.REGISTRATION_ENABLED;
      const missingSecret = spawnSync(process.execPath, ["dist/index.js"], {
        env: { ...productionEnv, JWT_SECRET: "" }, encoding: "utf8",
      });
      assert.equal(missingSecret.status, 1);
      assert.match(missingSecret.stderr, /JWT_SECRET/);

      const probe = createServer().listen(0, "127.0.0.1");
      await once(probe, "listening");
      const productionPort = probe.address().port;
      await new Promise((done) => probe.close(done));

      const { spawn } = await import("node:child_process");
      const child = spawn(process.execPath, ["dist/index.js"], {
        env: { ...productionEnv, PORT: String(productionPort) },
        stdio: ["ignore", "pipe", "inherit"],
      });
      const exit = once(child, "exit");
      try {
        await Promise.race([
          once(child.stdout, "data"),
          exit.then(([code]) => assert.fail("Server exited before listening: " + code)),
        ]);
        const base = "http://127.0.0.1:" + productionPort;
        await request("/api/auth/register", 404, { base, method: "POST", body: regularUser });
        const loggedIn = await request("/api/auth/login", 200, { base, method: "POST", body: admin });
        assert.match(loggedIn.headers.get("set-cookie"), /^__Host-starter_test_token=/);
        assert.match(loggedIn.headers.get("set-cookie"), /; Secure/);
        await request("/api/auth/me", 429, { base });
        await request("/api/health", 200, { base });
      } finally {
        child.kill();
        await exit;
      }
    });
  } finally {
    try {
      if (server) await new Promise((done) => server.close(done));
      await db?.destroy();
    } finally {
      stopDatabase();
    }
  }
});
