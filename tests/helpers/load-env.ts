import { readFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";

/**
 * Minimal .env loader for integration tests (mirrors tsx --env-file=.env):
 * values already present in process.env win. Called at module top level so
 * it runs before any test touches the database or JWT secret.
 */
export function loadLocalEnv(): void {
  const envPath = resolvePath(process.cwd(), ".env");
  let content: string;
  try {
    content = readFileSync(envPath, "utf8");
  } catch {
    return; // no .env (e.g. CI) — rely on real environment variables
  }
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    const value = rawValue.replace(/^["']|["']$/g, "");
    if (!(key in process.env) || process.env[key] === "") {
      process.env[key] = value;
    }
  }
}

loadLocalEnv();
