import Dexie, { type Table } from "dexie";

/**
 * Offline store (T7.2 / PRD §8).
 *
 * A separate IndexedDB database from the device token ("brightpath") because
 * the token module owns that database and its own upgrade path; keeping the
 * offline data isolated means neither can break the other.
 *
 * Tables:
 *  - pendingResults: completed practice runs waiting to be uploaded. The UUID
 *    is the server primary key, so a retried upload can never duplicate a row.
 *  - cachedActivities: downloaded course content, keyed by assignment, with
 *    the revision the child actually answered (PRD F10).
 *  - snapshots: last known activity list / progress / student identity, so a
 *    cold start offline can still show the login page and the child's work.
 *  - localBests: highest stars achieved per assignment on this device
 *    (mirrors the server's best-star rule for offline totals, T5.3).
 */

export interface PendingResult {
  /** Client-generated UUID, reused on every retry (idempotency). */
  id: string;
  assignmentId: string;
  activityRevision: number;
  correctCount: number;
  totalItems: number;
  durationMs: number;
  /** ISO timestamp of the moment the child finished, kept across sync. */
  completedAt: string;
  /** Local epoch ms when the record entered the queue (ordering). */
  createdAt: number;
  attempts: number;
  lastAttemptAt: number | null;
  /** Epoch ms before which this item must not be retried (backoff). */
  nextAttemptAt: number;
  lastError: string | null;
  /** The server refused this record; it is kept and shown as "Sync Failed". */
  rejected?: boolean;
}

export interface CachedActivity {
  assignmentId: string;
  content: unknown;
  revision: number;
  cachedAt: number;
}

export interface Snapshot {
  key: string;
  payload: unknown;
  cachedAt: number;
}

export interface LocalBest {
  assignmentId: string;
  bestStars: number;
  updatedAt: number;
}

class BrightPathOfflineDB extends Dexie {
  pendingResults!: Table<PendingResult, string>;
  cachedActivities!: Table<CachedActivity, string>;
  snapshots!: Table<Snapshot, string>;
  localBests!: Table<LocalBest, string>;

  constructor() {
    super("brightpath-offline");
    this.version(1).stores({
      pendingResults: "id, createdAt, nextAttemptAt",
      cachedActivities: "assignmentId, cachedAt",
      snapshots: "key",
      localBests: "assignmentId",
    });
  }
}

let db: BrightPathOfflineDB | null = null;

export function offlineAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

/** Lazily creates the database so server rendering never touches IndexedDB. */
export function getOfflineDb(): BrightPathOfflineDB | null {
  if (!offlineAvailable()) return null;
  // Recreate after an explicit close (app restart / browser connection reset).
  if (!db || db.hasBeenClosed()) db = new BrightPathOfflineDB();
  return db;
}

/** Closes the connection; the next call to getOfflineDb() reopens it. */
export function closeOfflineDb(): void {
  if (!db) return;
  db.close();
  db = null;
}
