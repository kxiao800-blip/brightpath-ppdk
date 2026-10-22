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

export async function queueResult(input: QueueResultInput): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;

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
  const entry = await db.pendingResults.get(id);
  if (!entry) return;

  const attempts = entry.attempts + 1;
  const delay = Math.min(BASE_BACKOFF_MS * 2 ** (attempts - 1), MAX_BACKOFF_MS);
  await db.pendingResults.put({
    ...entry,
    attempts,
    lastAttemptAt: Date.now(),
    nextAttemptAt: Date.now() + delay,
    lastError: error.slice(0, 300),
  });
}

export async function clearPendingResults(): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  await db.pendingResults.clear();
}

/**
 * Local best stars per assignment (offline mirror of AssignmentBest).
 * Replays can only raise the value, never lower it (PRD §9.1 anti-abuse).
 */
export async function raiseLocalBest(assignmentId: string, stars: number): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  const existing = await db.localBests.get(assignmentId);
  if (existing && existing.bestStars >= stars) return;
  await db.localBests.put({ assignmentId, bestStars: stars, updatedAt: Date.now() });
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
