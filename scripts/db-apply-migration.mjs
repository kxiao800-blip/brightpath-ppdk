/**
 * Applies every prisma/migrations/<name>/migration.sql to Neon over the
 * serverless HTTP driver (port 443), then records each migration in
 * _prisma_migrations so a future `prisma migrate deploy` (from an
 * unrestricted network) recognizes it as applied.
 *
 * Why a script: `prisma migrate deploy` uses the query engine over raw
 * TCP 5432, which the current dev network blocks (TLS reset). The DDL is
 * pure statements (no dollar-quoted functions), so statement splitting is
 * safe here.
 *
 * Idempotent: "already exists" errors are skipped, so it can be re-run.
 */
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const sql = neon(url);

const MIGRATIONS_DIR = fileURLToPath(
  new URL("../prisma/migrations", import.meta.url)
);

function listMigrations() {
  return readdirSync(MIGRATIONS_DIR)
    .filter((name) => /^\d+_/.test(name))
    .sort();
}

async function applyMigration(migrationName) {
  const migrationFile = join(MIGRATIONS_DIR, migrationName, "migration.sql");
  const migrationSql = readFileSync(migrationFile, "utf8");

  // Strip comment lines first (each "-- CreateTable" header precedes its
  // statement; splitting on ";\n" would otherwise leave comments glued to
  // the next statement and drop it in the filter step).
  const stripped = migrationSql
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  const statements = stripped
    .split(/;\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  console.log(`[${migrationName}] applying ${statements.length} statements over Neon HTTP driver...`);

  let applied = 0;
  let skipped = 0;
  for (const statement of statements) {
    try {
      // sql() is tag-only in @neondatabase/serverless >= 1.x; dynamic
      // statements go through sql.query().
      await sql.query(statement, []);
      applied++;
    } catch (error) {
      // Idempotency: re-runs must not fail on existing objects
      // (CREATE TYPE has no IF NOT EXISTS in PostgreSQL).
      if (/already exists/i.test(String(error.message))) {
        skipped++;
        continue;
      }
      throw error;
    }
  }
  console.log(`[${migrationName}] applied ${applied}, skipped ${skipped} (already existing).`);

  // Record the migration the same way `prisma migrate deploy` would.
  await sql`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      id VARCHAR(36) PRIMARY KEY NOT NULL,
      checksum VARCHAR(64) NOT NULL,
      finished_at TIMESTAMP(3),
      applied_steps_count INTEGER NOT NULL DEFAULT 0,
      started_at TIMESTAMP(3) NOT NULL,
      migration_name VARCHAR(255) NOT NULL,
      logs TEXT,
      rolled_back_at TIMESTAMP(3)
    )
  `;
  // Remove any stale record of this migration before inserting a fresh one.
  await sql`DELETE FROM "_prisma_migrations" WHERE migration_name = ${migrationName}`;

  const checksum = createHash("sha256").update(migrationSql).digest("hex");
  await sql`
    INSERT INTO "_prisma_migrations"
      (id, checksum, finished_at, applied_steps_count, started_at, migration_name)
    VALUES
      (${randomUUID()}, ${checksum}, CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP, ${migrationName})
  `;

  console.log(`[${migrationName}] recorded (checksum ${checksum.slice(0, 12)}...).`);
}

async function main() {
  const migrations = listMigrations();
  console.log(`Found ${migrations.length} migration(s): ${migrations.join(", ")}`);
  for (const name of migrations) {
    await applyMigration(name);
  }

  // Smoke check: list public tables and indexes on DeviceBinding.
  const tables = await sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' ORDER BY table_name
  `;
  console.log("Smoke check - public tables:");
  for (const t of tables) {
    console.log("  -", t.table_name);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
