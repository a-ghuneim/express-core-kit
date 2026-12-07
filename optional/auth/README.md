# Optional authentication

From the project root, run `npm run auth:setup`. The installer fills the dedicated API extension, installs auth dependencies, adds a users migration and integration tests, and extends `.env.example` without replacing existing settings. It leaves `src/app.ts` and your local `.env` alone. If the extension or an auth destination file has been customized, setup stops before writing. Copy the auth settings you need into your local `.env`.

| Setting | Purpose |
| --- | --- |
| `JWT_SECRET` | Required signing key of at least 32 characters. Generate one with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. |
| `JWT_TTL_SECONDS` | Token and cookie lifetime. Defaults to 900 seconds. |
| `COOKIE_NAME`, `COOKIE_SAME_SITE` | Cookie base name and `lax` or `strict`. Production adds `__Host-` and Secure. Use distinct cookie names for apps sharing a hostname. |
| `CSRF_TRUSTED_ORIGINS` | Comma-separated browser origins, such as `http://localhost:3001`. |
| `REGISTRATION_ENABLED` | Set to `true` to enable public registration. Defaults to `false`. |
| `LOGIN_RATE_LIMIT`, `LOGIN_RATE_WINDOW_SECONDS` | Defaults to 5 attempts per IP per 900 seconds. |
| `LOGIN_ACCOUNT_RATE_LIMIT`, `LOGIN_ACCOUNT_RATE_WINDOW_SECONDS` | Defaults to 3 attempts per normalized email and client IP or IPv6 subnet per 900 seconds. Successful responses release their slot. |
| `REGISTER_RATE_LIMIT`, `REGISTER_RATE_WINDOW_SECONDS` | Defaults to 5 attempts per IP per hour. |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | Initial administrator credentials. Passwords must be 12 to 128 characters. Remove these settings after bootstrap. |

With PostgreSQL running, execute:

```sh
npm run migrate
npm run bootstrap:admin
npm run dev
```

The bootstrap command refuses to create another administrator when one already exists. Server startup never provisions accounts. To protect a new route, use `authenticate` before `authorize("admin")`. The middleware reads the current account and role from PostgreSQL on each request. To add roles, extend `UserRole` and update the role constraint in a new migration.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/auth/login` | Sign in with email and password. |
| `POST /api/auth/logout` | Clear the session cookie. |
| `GET /api/auth/me` | Return the signed-in user with public fields only. |
| `GET /api/auth/admin` | Example administrator-only route. |
| `POST /api/auth/register` | Create a least-privileged user when enabled. |

Send `X-CSRF-Protection: 1` on every API write, including login, registration, and logout. Configure the browser origin in `CSRF_TRUSTED_ORIGINS`. The middleware checks Origin or falls back to Referer when either is supplied. Requests without either header still need the custom header. Use same-origin hosting for cookie auth. CORS does not allow credentialed cross-origin requests.

Import `postman/Express Auth.postman_collection.json` after setup. Fill in private local credential values, log in, and let Postman's cookie jar send the cookie. Postman can omit Origin and Referer. Run `npm test` to run the core and auth suites against disposable containers.

Login combines an IP limit with an email-and-network limit. The second limiter stores a keyed digest instead of a raw email and uses the same policy for existing and unknown accounts. Limits return `429` with `Retry-After`. A client on another network can still sign in, and a single network's window expires automatically. Distributed guessing can still span multiple networks. For multiple server instances, use a shared store such as Redis with distinct prefixes for each limiter. Keep the signing key consistent across instances so they generate matching limiter keys.

Logout clears the cookie. A copied JWT remains usable until expiry if the account still exists. Add server-side revocation when you need immediate session invalidation.
