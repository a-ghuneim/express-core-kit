import { z } from "zod";

export const databaseIdSchema = z.number().int().positive().max(2_147_483_647);
const integerString = z.string().regex(/^[1-9]\d*$/).transform(Number);

export const idParamSchema = z.object({ id: integerString.pipe(databaseIdSchema) });
export const uuidParamSchema = z.object({ id: z.uuid() });

export const paginationSchema = z.strictObject({
  page: integerString.pipe(z.number().int().max(1_000_000)).prefault("1"),
  limit: integerString.pipe(z.number().int().max(100)).prefault("10"),
});

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const passwordSchema = z.string().min(12).max(128);
