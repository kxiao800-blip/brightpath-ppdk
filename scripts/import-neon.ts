/** One-time transfer. Only the source SELECTs use Neon. Never log row contents. */
import { neon } from "@neondatabase/serverless";
import { oracleConnection } from "../src/lib/db";
import oracledb from "oracledb";
import { isDeepStrictEqual } from "node:util";
import { ENTITY_META, type EntityName } from "../src/lib/entities";

const sourceTables: Record<EntityName, string> = {
  user: "User",
  learningClass: "Class",
  student: "Student",
  deviceBinding: "DeviceBinding",
  learningActivity: "Activity",
  activityItem: "ActivityItem",
  assignment: "Assignment",
  activityAttempt: "ActivityResult",
  studentReward: "AssignmentBest",
};

async function main() {
  const mode = process.argv[2];
  if (mode !== "check" && mode !== "apply") throw Error("Use check or apply");
  const { DATABASE_URL } = process.env;
  const connection = oracleConnection();
  if (!DATABASE_URL || !new URL(DATABASE_URL).hostname.endsWith(".neon.tech")) throw Error("Expected Neon source");
  if (mode === "apply" && !/tcps/i.test(connection.connectString)) throw Error("Cloud import requires TCPS");

  // Preserve the UTC timestamps used by the old Prisma schema.
  process.env.TZ = "UTC";
  const sql = neon(DATABASE_URL);
  const tables = (Object.keys(sourceTables) as EntityName[]).map((name) => ({
    ...ENTITY_META[name], source: sourceTables[name],
  }));
  const snapshot = await sql.transaction(
    tables.map(({ source, columns }) => {
      const fields = Object.keys(columns).map((key) => `"${key}"`).join(", ");
      return sql.query(`SELECT ${fields} FROM "${source}"`);
    }),
    { isolationLevel: "RepeatableRead", readOnly: true },
  );

  const db = await oracledb.getConnection(connection);
  try {
    await db.execute("ALTER SESSION SET TIME_ZONE = '+00:00'");
    for (const [index, { table, columns, booleans }] of tables.entries()) {
      const target = mode === "check" ? "ORA$PTT_" + table : table;
      if (mode === "check") {
        await db.execute(`CREATE PRIVATE TEMPORARY TABLE ${target} ON COMMIT DROP DEFINITION AS SELECT * FROM ${table} WHERE 1=0`);
      } else {
        await db.execute(`LOCK TABLE ${table} IN EXCLUSIVE MODE NOWAIT`);
        const result = await db.execute(`SELECT 1 FROM ${table} WHERE ROWNUM = 1`);
        if (result.rows?.length) throw Error(`${table} must be empty`);
      }

      const keys = Object.keys(columns);
      const names = Object.values(columns).join(", ");
      const values = keys.map((_, i) => ":" + (i + 1)).join(", ");
      const rows = snapshot[index].map((record) => keys.map((key) => {
        const value = record[key];
        if (value === null || value === "") return null;
        return booleans.includes(key) ? Number(value) : value;
      }));
      if (rows.length) {
        await db.executeMany(`INSERT INTO ${target} (${names}) VALUES (${values})`, rows);
      }
      const saved = await db.execute<unknown[]>(`SELECT ${names} FROM ${target}`, [], { outFormat: oracledb.OUT_FORMAT_ARRAY });
      const byId = new Map(rows.map((row) => [row[0], row]));
      if (saved.rows?.length !== rows.length || saved.rows.some((row) => !isDeepStrictEqual(row, byId.get(row[0])))) {
        throw Error(`${table} verification failed`);
      }
      console.log(table, rows.length, "verified");
    }
    if (mode === "apply") await db.commit();
    else await db.rollback();
    console.log(mode === "apply" ? "Transfer committed" : "Rehearsal rolled back");
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Transfer failed", error.code ?? error.message.split("\n")[0]);
  process.exitCode = 1;
});
