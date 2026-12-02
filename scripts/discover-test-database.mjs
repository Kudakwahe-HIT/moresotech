import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";

/** All test writes are qualified into a newly-created, validated scratch schema. */
export async function createTestDatabase(kind = "test", ownProfiles = true) {
  if (process.env.NODE_ENV === "production") throw new Error("Scratch database fixtures cannot run with NODE_ENV=production");
  if (!["test", "preview"].includes(kind)) throw new Error("Invalid test database kind");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for database integration tests");
  const sql = neon(process.env.DATABASE_URL);
  const schema = `codex_discover_${kind}_${randomBytes(6).toString("hex")}`;
  if (!/^codex_discover_(?:preview|test)_[a-f0-9]{12}$/.test(schema)) throw new Error("Invalid test schema");
  const quoted = `"${schema}"`;
  await sql.query(`CREATE SCHEMA ${quoted}`);
  try {
    if (ownProfiles) await sql.query(`CREATE TABLE ${quoted}.profiles (id text PRIMARY KEY, email text NOT NULL, first_name text, last_name text, image_url text, role text NOT NULL DEFAULT 'student', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`);
    let migration = readFileSync(resolve(import.meta.dirname, "../drizzle/0006_discover_korea.sql"), "utf8");
    for (const table of ["discover_attempts", "discover_events", "discover_rate_limits"]) migration = migration.replaceAll(`"${table}"`, `${quoted}."${table}"`);
    if (ownProfiles) migration = migration.replaceAll('"public"."profiles"', `${quoted}."profiles"`);
    for (const statement of migration.split("--> statement-breakpoint").map((part) => part.trim()).filter(Boolean)) await sql.query(statement);
  } catch (error) { await sql.query(`DROP SCHEMA ${quoted} CASCADE`); throw error; }
  return { sql, schema, quoted, cleanup: () => sql.query(`DROP SCHEMA ${quoted} CASCADE`) };
}
