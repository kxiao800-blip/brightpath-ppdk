/**
 * Applies database/migrations/*.sql to Oracle, once each, in name order.
 * Applied files are recorded in SCHEMA_MIGRATION, so re-running is safe.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { closeDatabase, execute } from "../src/lib/db";

const DIRECTORY = join(process.cwd(), "database", "migrations");

async function main() {
  const { rows: existing } = await execute(
    "SELECT 1 FROM USER_TABLES WHERE TABLE_NAME = 'SCHEMA_MIGRATION'",
  );
  if (existing.length === 0) {
    await execute(
      "CREATE TABLE SCHEMA_MIGRATION (NAME VARCHAR2(200) PRIMARY KEY, APPLIED_AT TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL)",
    );
  }
  const { rows } = await execute<{ NAME: string }>("SELECT NAME FROM SCHEMA_MIGRATION");
  const applied = new Set(rows.map((row) => row.NAME));

  for (const file of readdirSync(DIRECTORY).filter((name) => name.endsWith(".sql")).sort()) {
    if (applied.has(file)) {
      console.log(`${file}: already applied`);
      continue;
    }
    const statements = readFileSync(join(DIRECTORY, file), "utf8")
      .replace(/\r/g, "")
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n")
      .split(/;\s*(?:\n|$)/)
      .map((statement) => statement.trim())
      .filter(Boolean);
    for (const statement of statements) await execute(statement);
    await execute("INSERT INTO SCHEMA_MIGRATION (NAME) VALUES (:name)", { name: file });
    console.log(`${file}: applied ${statements.length} statements`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
