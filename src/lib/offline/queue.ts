import { getOfflineDb, type PendingResult } from "@/lib/offline/db";
import { starsFor } from "@/engines/scoring";

/**
 * Pending-result queue (T7.2/T7.3).
 *
 * Every completed run is written here first, before any network call. The
 * record uses the client UUID as its key so replays of the same upload are
 * deduplicated on the server, and it survives closing the app.
 */

export interface QueueResultInput {
  id: string;
  assignmentId: string;
  activityRevision: number;
  correctCount: number;
  totalItems: number;
  durationMs: number;
  completedAt: string;
}

const BASE_BACKOFF_MS = 30_000;
const MAX_BACKOFF_MS = 15 * 60_000;
/** A refused record is offered again once a day, or when an adult asks. */
const REJECTED_RETRY_MS = 24 * 60 * 60_000;

/** The three states promised to staff and children for every finished run. */
export type SyncState = "Synced" | "Pending Sync" | "Sync Failed";

export interface SyncCounts {
  pending: number;
  failed: number;
}

/** Stores a run; false means this browser cannot store it. */
export async function queueResult(input: QueueResultInput): Promise<boolean> {
  const db = getOfflineDb();
  if (!db) return false;

  await db.transaction("rw", db.pendingResults, async () => {
    const existing = await db.pendingResults.get(input.id);
    if (existing) return; // same completion retried: keep original attempt data

    await db.pendingResults.put({
      ...input,
      createdAt: Date.now(),
      attempts: 0,
      lastAttemptAt: null,
      nextAttemptAt: 0,
      lastError: null,
    });
  });
  return true;
}

/**
 * Keeps a record the server refused, so nothing a child did is thrown away.
 * It no longer counts as waiting and does not hold up the other records.
 */
export async function markRejected(id: string, error: string): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  const now = Date.now();
  await db.pendingResults
    .where("id")
    .equals(id)
    .modify((entry) => {
      entry.attempts += 1;
      entry.lastAttemptAt = now;
      entry.nextAttemptAt = now + REJECTED_RETRY_MS;
      entry.lastError = error.slice(0, 300);
      entry.rejected = true;
    });
}

/** Makes every stored record ready for an immediate retry. */
export async function retryAllNow(): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  await db.pendingResults.toCollection().modify({ nextAttemptAt: 0 });
}

export async function syncCounts(): Promise<SyncCounts> {
  const rows = await listPendingResults();
  const failed = rows.filter((row) => row.rejected).length;
  return { pending: rows.length - failed, failed };
}

/** State of one finished run: a record leaves the store only once uploaded. */
export async function syncStateOf(id: string): Promise<SyncState> {
  const row = await getOfflineDb()?.pendingResults.get(id);
  if (!row) return "Synced";
  return row.rejected ? "Sync Failed" : "Pending Sync";
}

export async function listPendingResults(): Promise<PendingResult[]> {
  const db = getOfflineDb();
  if (!db) return [];
  return db.pendingResults.orderBy("createdAt").toArray();
}

export async function pendingResultCount(): Promise<number> {
  const db = getOfflineDb();
  if (!db) return 0;
  return db.pendingResults.count();
}

export async function deletePendingResult(id: string): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  await db.pendingResults.delete(id);
}

/** Records a transient failure and schedules the next retry with backoff. */
export async function markPendingFailure(id: string, error: string): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  const now = Date.now();
  await db.pendingResults.where("id").equals(id).modify((entry) => {
    entry.attempts += 1;
    const delay = Math.min(BASE_BACKOFF_MS * 2 ** (entry.attempts - 1), MAX_BACKOFF_MS);
    entry.lastAttemptAt = now;
    entry.nextAttemptAt = now + delay;
    entry.lastError = error.slice(0, 300);
  });
}


/**
 * Local best stars per assignment (offline mirror of AssignmentBest).
 * Replays can only raise the value, never lower it (PRD §9.1 anti-abuse).
 */
export async function raiseLocalBest(assignmentId: string, stars: number): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  await db.transaction("rw", db.localBests, async () => {
    const existing = await db.localBests.get(assignmentId);
    if (existing && existing.bestStars >= stars) return;
    await db.localBests.put({ assignmentId, bestStars: stars, updatedAt: Date.now() });
  });
}

export async function getLocalBests(): Promise<Record<string, number>> {
  const db = getOfflineDb();
  if (!db) return {};
  const rows = await db.localBests.toArray();
  return Object.fromEntries(rows.map((row) => [row.assignmentId, row.bestStars]));
}

/** Stars implied by a queued run, computed with the same rule as the server. */
export function pendingStars(result: PendingResult): number {
  return starsFor(result.correctCount, result.totalItems);
}

/** Highest local stars per assignment, including not-yet-synced runs. */
export async function localBestIncludingPending(): Promise<Record<string, number>> {
  const bests = await getLocalBests();
  for (const result of await listPendingResults()) {
    const stars = pendingStars(result);
    bests[result.assignmentId] = Math.max(bests[result.assignmentId] ?? 0, stars);
  }
  return bests;
}
