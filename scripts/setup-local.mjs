import { randomBytes } from "node:crypto";
import { existsSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

// SQL*Plus prompts directly. The application never receives the SYSTEM password.
const pending = ".env.setup";
const sql = ".env.setup.sql";
if ([".env", pending, sql].some(existsSync)) {
  console.error("Local configuration already exists. See docs/DEPLOYMENT.md before retrying.");
  process.exit(1);
}

const password = "Bp9" + randomBytes(13).toString("hex");
const service = "localhost:1521/FREEPDB1";
writeFileSync(pending, [
  "ORACLE_USER=BRIGHTPATH_DEMO",
  "ORACLE_PASSWORD=" + password,
  "ORACLE_CONNECT_STRING=" + service,
  "JWT_SECRET=" + randomBytes(32).toString("hex"),
  "",
].join("\n"), { flag: "wx", mode: 0o600 });

writeFileSync(sql, `SET ECHO OFF VERIFY OFF
WHENEVER OSERROR EXIT FAILURE
WHENEVER SQLERROR EXIT FAILURE
CREATE USER BRIGHTPATH_DEMO IDENTIFIED BY "${password}" QUOTA 100M ON USERS;
GRANT CREATE SESSION, CREATE TABLE TO BRIGHTPATH_DEMO;
EXIT SUCCESS
`, { flag: "wx", mode: 0o600 });

try {
  const result = spawnSync("sqlplus", ["-L", "system@" + service, "@" + sql], { stdio: "inherit" });
  if (result.status !== 0) {
    console.error("Setup stopped. Check SQL*Plus, the local Oracle service and the SYSTEM password.");
    process.exitCode = 1;
  } else {
    renameSync(pending, ".env");
  }
} finally {
  unlinkSync(sql);
  if (existsSync(pending)) unlinkSync(pending);
}
