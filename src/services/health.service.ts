import db from "../config/database.js";

export async function checkDatabase(): Promise<void> {
  await db.select(db.raw("1")).timeout(2000, { cancel: true });
}
