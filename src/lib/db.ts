import { AsyncLocalStorage } from "node:async_hooks";
import oracledb from "oracledb";

/**
 * Oracle Database access (A1 Figures 3 and 4): connection pool, statement
 * execution and transactions. Only the repository layer imports this module.
 *
 * node-oracledb runs in Thin mode, i.e. pure JavaScript with no Oracle client
 * to install, so the same code talks to a local Oracle Free database and to
 * Oracle Autonomous Database over TLS from a serverless host.
 */

export type Binds = Record<string, unknown>;

const globalForDb = globalThis as unknown as { oraclePool?: Promise<oracledb.Pool> };
const activeTransaction = new AsyncLocalStorage<oracledb.Connection>();

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Copy .env.example to .env first.`);
  return value;
}

export function oracleConnection() {
  const walletContent = process.env.ORACLE_WALLET_PEM?.replace(/\\n/g, "\n");
  return {
    user: required("ORACLE_USER"),
    password: required("ORACLE_PASSWORD"),
    connectString: required("ORACLE_CONNECT_STRING"),
    ...(walletContent && { walletContent, walletPassword: required("ORACLE_WALLET_PASSWORD") }),
  };
}

function getPool(): Promise<oracledb.Pool> {
  if (!globalForDb.oraclePool) {
    const created = oracledb.createPool({
      ...oracleConnection(),
      poolMin: 0,
      poolMax: 4,
      poolIncrement: 1,
      poolTimeout: 60,
    });
    globalForDb.oraclePool = created;
    // A failed start must not poison every later request.
    created.catch(() => {
      if (globalForDb.oraclePool === created) globalForDb.oraclePool = undefined;
    });
  }
  return globalForDb.oraclePool;
}

/** Runs one statement, inside the surrounding transaction when there is one. */
export async function execute<T = Record<string, unknown>>(
  sql: string,
  binds: Binds = {},
): Promise<{ rows: T[]; rowsAffected: number }> {
  const run = async (connection: oracledb.Connection, autoCommit: boolean) => {
    const result = await connection.execute<T>(sql, binds as oracledb.BindParameters, {
      autoCommit,
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });
    return { rows: result.rows ?? [], rowsAffected: result.rowsAffected ?? 0 };
  };

  const transaction = activeTransaction.getStore();
  if (transaction) return run(transaction, false);

  const connection = await (await getPool()).getConnection();
  try {
    return await run(connection, true);
  } finally {
    await connection.close();
  }
}

/**
 * All-or-nothing unit of work. Repository calls made inside `work` join the
 * transaction automatically; nested calls reuse the outer one.
 */
export async function withTransaction<T>(work: () => Promise<T>): Promise<T> {
  if (activeTransaction.getStore()) return work();

  const connection = await (await getPool()).getConnection();
  try {
    const result = await activeTransaction.run(connection, work);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    await connection.close();
  }
}

/** Closes the pool (scripts and test suites; the web server keeps it open). */
export async function closeDatabase(): Promise<void> {
  const pool = globalForDb.oraclePool;
  globalForDb.oraclePool = undefined;
  if (pool) await (await pool).close(0);
}

/** ORA-00001: a unique constraint or unique index rejected the row. */
export function isUniqueViolation(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  return /ORA-00001/.test(`${code ?? ""} ${message ?? ""}`);
}
