# Express TypeScript Starter

Build a REST API with Express.js 5, strict TypeScript, and PostgreSQL. Start with a health-checked API and a migration workflow, then add your own routes and data model. Install the optional authentication module if your application needs user accounts.

## Features

- **Core API**. Express.js 5, TypeScript, PostgreSQL, Knex.js migrations and seeds, Zod environment and request validation, and Docker Compose for local PostgreSQL.
- **HTTP defaults**. Centralized error handling, request logging, Helmet security headers, configurable CORS, per-IP rate limiting, and liveness and database readiness checks.
- **Automated testing**. Node.js test runner with disposable PostgreSQL containers.
- **Optional authentication**. User accounts, Argon2id password hashing, JWT cookies, and authentication and role authorization middleware.

## Tech Stack

| Technology | Role |
| --- | --- |
| Node.js 24+ and Express.js 5 | API runtime and routing |
| TypeScript and tsx | Type checking, compilation, and development watch mode |
| PostgreSQL 17 and Knex.js | Database, queries, migrations, and seeds |
| Zod | Environment and request validation |
| Docker Compose | Local PostgreSQL |
| Node.js test runner | Automated tests |

## Quick Start

Install Node.js 24 or later with npm, Git, and Docker with the Compose plugin. Start Docker before running the database commands.

1. Open the [template repository](https://github.com/a-ghuneim/express-typescript-starter) on GitHub. Select **Use this template**, then **Create a new repository**. Choose an owner and name for your application and create the repository.
2. Replace `YOUR-ACCOUNT` and `my-api` with your new repository's owner and name, then run:

   ```sh
   git clone https://github.com/YOUR-ACCOUNT/my-api.git
   cd my-api
   npm ci
   ```

3. Create your local environment file.

   **Windows PowerShell**

   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS and Linux**

   ```sh
   cp .env.example .env
   ```

4. Open `.env` and set `POSTGRES_PASSWORD` to a unique local password. For the included Docker setup, keep `DB_HOST=127.0.0.1`, `DB_PORT=55432`, `POSTGRES_USER=starter_app`, `POSTGRES_DB=starter_app`, and `DB_SSL=false`. Change `DB_PORT` if another project uses that port.

5. Start PostgreSQL, apply migrations, and start the API. The commands are the same in PowerShell, macOS, and Linux.

   ```sh
   docker compose up -d --wait db
   npm run migrate
   npm run dev
   ```

   For an existing PostgreSQL instance, set the database connection values to match it and begin with `npm run migrate`. Set `DB_SSL=true` if the instance requires TLS.

6. Open [liveness](http://localhost:3001/api/health) to confirm the API is running and [readiness](http://localhost:3001/api/health/ready) to check its PostgreSQL connection. If you change `PORT`, update the URLs accordingly.

## Optional Authentication

Run the installer from the project root:

```sh
npm run auth:setup
```

The installer adds a users migration, login, logout, a current-user endpoint, and optional public registration. Passwords are hashed with Argon2id. Login sets a short-lived JWT in an HttpOnly cookie. The module includes authentication and role authorization middleware, CSRF protection, and limits for login and registration. Enable public registration with `REGISTRATION_ENABLED=true` when your application needs it.

Copy the auth settings you need from the updated `.env.example` into your local `.env`. Generate a signing key with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`, paste the result into `JWT_SECRET`, and run `npm run migrate`.

To create your first administrator, set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`, run `npm run bootstrap:admin`, then remove both settings from `.env`. Start or restart the API with `npm run dev`.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/auth/login` | Sign in and set the session cookie |
| `POST /api/auth/logout` | Clear the session cookie |
| `GET /api/auth/me` | Return the signed-in user |
| `POST /api/auth/register` | Create a user when public registration is enabled |
| `GET /api/auth/admin` | Try an administrator-only route |

Send `X-CSRF-Protection: 1` on writes after installing auth and configure your browser origin in `CSRF_TRUSTED_ORIGINS`. The setup guide covers cookie behavior, environment settings, and route protection. [Optional authentication guide](optional/auth/README.md)

## Build Your API

| Path | Purpose |
| --- | --- |
| `src/app.ts`, `src/index.ts` | Configure Express and start the server |
| `src/routes/`, `src/controllers/`, `src/services/` | Define endpoints, handle responses, and implement application logic |
| `src/middleware/`, `src/validators/`, `src/errors/` | Reuse request validation and HTTP error handling |
| `src/config/` | Configure the environment and database |
| `src/database/migrations/`, `src/database/seeds/` | Define schema changes and load development data |

Mount your routes on the API extension router in `src/routes/api-extension.ts`. If you plan to use authentication, run its installer before customizing that router. Generate your first migration with `npm run migrate:make -- create_notes` and apply it with `npm run migrate`.

## Testing and Build

```sh
npm run typecheck
npm test
npm run build
npm start
```

Run `npm test` with Docker running. It compiles the API and uses disposable PostgreSQL containers with their own configuration. After you install authentication, the same command also runs the auth suite. Import the health endpoints into Postman to try them manually. [Postman collection](postman/Express%20TypeScript%20Starter.postman_collection.json)

For the compiled server, run `npm run build` and then `npm start` with your environment configured.
