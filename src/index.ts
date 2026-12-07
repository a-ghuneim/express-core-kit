import app from "./app.js";
import { env } from "./config/env.js";
import db from "./config/database.js";

const server = app.listen(env.PORT, () => {
  console.log(`API listening on port ${env.PORT}`);
});

server.on("error", async () => {
  console.error("Unable to start the HTTP server");
  process.exitCode = 1;
  await db.destroy();
});

function stopServer(): void {
  server.close(async () => {
    await db.destroy();
  });
}

process.once("SIGINT", stopServer);
process.once("SIGTERM", stopServer);
