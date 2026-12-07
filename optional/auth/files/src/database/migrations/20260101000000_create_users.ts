import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("users", (table) => {
    table.increments("id");
    table.string("email", 254).notNullable().unique();
    table.text("password_hash").notNullable();
    table.text("role").notNullable().defaultTo("user").checkIn(["admin", "user"]);
    table.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable("users");
}
