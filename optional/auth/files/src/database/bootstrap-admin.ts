import { z } from "zod";
import db from "../config/database.js";
import { AppError } from "../errors/AppError.js";
import { bootstrapAdmin } from "../services/user.service.js";
import { emailSchema, passwordSchema } from "../validators/common.validator.js";

const bootstrapSchema = z.object({
  BOOTSTRAP_ADMIN_EMAIL: emailSchema,
  BOOTSTRAP_ADMIN_PASSWORD: passwordSchema,
});

async function main(): Promise<void> {
  try {
    const result = bootstrapSchema.safeParse(process.env);
    if (!result.success) {
      const fields = Object.keys(z.flattenError(result.error).fieldErrors).join(", ");
      throw new AppError(400, `Invalid bootstrap configuration: ${fields}`);
    }

    await bootstrapAdmin({
      email: result.data.BOOTSTRAP_ADMIN_EMAIL,
      password: result.data.BOOTSTRAP_ADMIN_PASSWORD,
    });
    console.log("Initial administrator created");
  } catch (error) {
    console.error(error instanceof AppError ? error.message : "Administrator bootstrap failed");
    process.exitCode = 1;
  } finally {
    await db.destroy();
  }
}

void main();
