import type { StudentActivityContent, StudentActivitySummary } from "@/engines/content";
import {
  cacheActivities,
  cacheActivityContent,
  cacheProgress,
  contentAssetUrls,
  getCachedActivityContent,
  type StudentProgressView,
} from "@/lib/offline/cache";
import {
  deletePendingResult,
  listPendingResults,
  markPendingFailure,
  markRejected,
  pendingResultCount,
  retryAllNow,
  type QueueResultInput,
} from "@/lib/offline/queue";
import {
  getStoredSession,
  resolveAndStoreSession,
} from "@/lib/session/student-session";

/**
 * Sync client (T7.3 / PRD §8).
 *
 * Triggers: app start, "online", tab visibility, plus a 60 s poll. A
 * navigator.locks lock keeps two tabs from uploading the same queue entries.
 * Transient failures back off exponentially. A record the server refuses
 * (400/404/409) stays on the tablet as "Sync Failed" and is skipped, so it is
 * never lost and never blocks the rest. When the server confirms the device is
 * unbound, syncing stops and local identity is wiped (PRD F9).
 */

export type SyncStatus = "ok" | "offline" | "unbound" | "busy";

export interface SyncSummary {
  status: SyncStatus;
  synced: number;
  remaining: number;
}

export interface DrainOutcome {
  synced: number;
  rejected: number;
  remaining: number;
  unbound: boolean;
  networkFailed: boolean;
}

const SESSION_REFRESH_MARGIN_MS = 60_000;

/** Sends one finished run. The UUID makes repeated uploads harmless. */
export function uploadResult(
  token: string,
  item: QueueResultInput,
  syncedFrom: "ONLINE" | "OFFLINE_SYNC",
): Promise<Response> {
  return fetch("/api/student/results", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      resultId: item.id,
      assignmentId: item.assignmentId,
      activityRevision: item.activityRevision,
      correctCount: item.correctCount,
      totalItems: item.totalItems,
      durationMs: item.durationMs,
      completedAt: item.completedAt,
      syncedFrom,
    }),
  });
}

/**
 * Uploads every ready queued result with the given student token.
 * Exported for tests and for callers that already hold a fresh session.
 */
export async function drainPendingResults(token: string, onlineResultId?: string): Promise<DrainOutcome> {
  const pending = await listPendingResults();
  const now = Date.now();
  let synced = 0;
  let rejected = 0;
  let networkFailed = false;
  let unbound = false;

  for (const item of pending) {
    if (item.nextAttemptAt > now) continue;

    let res: Response;
    try {
      const immediate = item.id === onlineResultId && item.attempts === 0;
      res = await uploadResult(token, item, immediate ? "ONLINE" : "OFFLINE_SYNC");
    } catch {
      await markPendingFailure(item.id, "network unreachable");
      networkFailed = true;
      break;
    }

    if (res.ok) {
      await deletePendingResult(item.id);
      synced += 1;
      continue;
    }

    if (res.status === 401 || res.status === 403) {
      unbound = true;
      break;
    }

    if (res.status >= 500) {
      await markPendingFailure(item.id, `server error ${res.status}`);
      networkFailed = true;
      break;
    }

    // 408/429 mean "later", everything else here is a refusal of this record.
    if (res.status === 408 || res.status === 429) {
      await markPendingFailure(item.id, `server busy ${res.status}`);
      networkFailed = true;
      break;
    }
    await markRejected(item.id, `server refused ${res.status}`);
    rejected += 1;
  }

  return {
    synced,
    rejected,
    remaining: await pendingResultCount(),
    unbound,
    networkFailed,
  };
}

function busySummary(remaining: number): SyncSummary {
  return { status: "busy", synced: 0, remaining };
}

interface LockManagerLike {
  request(
    name: string,
    options: { ifAvailable: boolean },
    callback: (lock: unknown) => Promise<SyncSummary>,
  ): Promise<SyncSummary>;
}

function getLocks(): LockManagerLike | null {
  if (typeof navigator === "undefined") return null;
  const locks = (navigator as unknown as { locks?: LockManagerLike }).locks;
  return locks && typeof locks.request === "function" ? locks : null;
}

async function performSync(onlineResultId?: string): Promise<SyncSummary> {
  let session = getStoredSession();
  if (!session) {
    // Not signed in (e.g. teacher pages): nothing to upload.
    return { status: "ok", synced: 0, remaining: await pendingResultCount() };
  }

  if (!session.token || session.expiresAt < Date.now() + SESSION_REFRESH_MARGIN_MS) {
    const outcome = await resolveAndStoreSession();
    if (outcome.status === "unbound") {
      return { status: "unbound", synced: 0, remaining: 0 };
    }
    if (outcome.status === "offline") {
      return { status: "offline", synced: 0, remaining: await pendingResultCount() };
    }
    session = outcome.session;
  }
  if (!session.token) {
    return { status: "offline", synced: 0, remaining: await pendingResultCount() };
  }

  let token = session.token;
  let outcome = await drainPendingResults(token, onlineResultId);

  if (outcome.unbound) {
    // An expired JWT also answers 401: re-resolve before declaring unbind.
    const retry = await resolveAndStoreSession();
    if (retry.status === "unbound") {
      return { status: "unbound", synced: outcome.synced, remaining: 0 };
    }
    if (retry.status !== "ok" || !retry.session.token) {
      return { status: "offline", synced: outcome.synced, remaining: outcome.remaining };
    }
    token = retry.session.token;
    const firstPass = outcome.synced;
    outcome = await drainPendingResults(token, onlineResultId);
    outcome.synced += firstPass;
    // Only session resolution can confirm unbinding and clear the tablet.
    if (outcome.unbound) {
      return { status: "offline", synced: outcome.synced, remaining: outcome.remaining };
    }
  }

  if (outcome.synced > 0) await refreshProgressSnapshot(token);

  return {
    status: outcome.networkFailed ? "offline" : "ok",
    synced: outcome.synced,
    remaining: outcome.remaining,
  };
}

/**
 * Drains the queue. Returns "busy" when another tab already holds the lock,
 * so overlapping tabs never double-submit (the server UUID is idempotent too).
 */
export async function syncPendingResults(onlineResultId?: string): Promise<SyncSummary> {
  const locks = getLocks();
  const remaining = await pendingResultCount();

  if (!locks) return performSync(onlineResultId);

  const summary = await locks.request(
    "brightpath-offline-sync",
    { ifAvailable: true },
    async (lock) => (lock ? performSync(onlineResultId) : busySummary(remaining)),
  );
  return summary ?? busySummary(remaining);
}

/** "Try again" button: ignores the waiting times and sends everything now. */
export async function syncNow(): Promise<SyncSummary> {
  await retryAllNow();
  return syncPendingResults();
}

async function refreshProgressSnapshot(token: string): Promise<void> {
  try {
    const res = await fetch("/api/student/progress", {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    await cacheProgress((await res.json()) as StudentProgressView);
  } catch {
    // Snapshot refresh is best-effort.
  }
}

// Only a recent authenticated list can vouch for the saved version and difficulty.
let latestList: { token: string; list: StudentActivitySummary[]; expires: number } | undefined;

// A previous list may be displayed while refreshing, but only a fresh one can start a game.
export function previousActivityList(token: string) {
  return latestList?.token === token ? latestList.list : null;
}

const downloads = new Map<string, Promise<StudentActivityContent | null>>();

function downloadActivity(summary: StudentActivitySummary, token: string) {
  const key = JSON.stringify([token, summary.assignmentId, summary.activityId, summary.revision, summary.difficulty]);
  const pending = downloads.get(key);
  if (pending) return pending;
  const request = (async () => {
    const saved = await getCachedActivityContent(summary.assignmentId);
    if (saved && saved.activityId === summary.activityId && saved.revision === summary.revision &&
        saved.difficulty === summary.difficulty) return saved;

    const res = await fetch(`/api/student/activities/${summary.assignmentId}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const content = (await res.json()) as StudentActivityContent;
    await cacheActivityContent(content);
    return content;
  })().finally(() => downloads.delete(key));
  downloads.set(key, request);
  return request;
}

export async function loadListedActivity(assignmentId: string, token: string) {
  if (!latestList || latestList.token !== token || Date.now() >= latestList.expires) return null;
  const summary = latestList.list.find((item) => item.assignmentId === assignmentId);
  if (!summary) return null;
  return downloadActivity(summary, token).catch(() => null);
}

/**
 * Downloads every assigned course plus its pictures/audio (T7.5). Runs after
 * an online list load, so the child can start offline next time.
 */
export async function prefetchActivitiesForOffline(
  list: StudentActivitySummary[],
  token: string,
): Promise<void> {
  latestList = { token, list, expires: Date.now() + 60_000 };
  await cacheActivities(list);

  const assetUrls = new Set<string>();
  // Fetch two packs at a time, prioritising the same low-star activity as Play.
  const ordered = [...list].sort((a, b) => a.bestStars - b.bestStars);
  for (let i = 0; i < ordered.length; i += 2) {
    try {
      if (latestList.list !== list) break;
      const batch = ordered.slice(i, i + 2);
      const contents = await Promise.all(batch.map((item) => downloadActivity(item, token)));
      for (const content of contents) {
        if (!content) continue;
        for (const url of contentAssetUrls(content)) assetUrls.add(url);
      }
    } catch {
      // Offline mid-download: keep what we already cached.
      break;
    }
  }

  if (assetUrls.size > 0) await cacheUrlsInServiceWorker([...assetUrls]);
}

/** Asks the service worker to precache picture/audio assets (T7.5). */
export async function cacheUrlsInServiceWorker(urls: string[]): Promise<void> {
  if (process.env.NODE_ENV !== "production") return;
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const worker = navigator.serviceWorker.controller ?? registration.active;
    worker?.postMessage({ type: "CACHE_URLS", urls });
  } catch {
    // No worker (dev / unsupported browser): assets stay network-only.
  }
}

/**
 * Wires the three triggers plus a 60 s poll. Returns a cleanup function.
 */
export function startSyncTriggers(): () => void {
  if (typeof window === "undefined") return () => undefined;

  const run = () => {
    void syncPendingResults().catch(() => undefined);
  };

  // Coming back online is news: do not sit out the rest of a waiting time.
  const onOnline = () => void syncNow().catch(() => undefined);
  const onVisible = () => {
    if (document.visibilityState === "visible") run();
  };

  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisible);
  const interval = window.setInterval(run, 60_000);
  run();

  return () => {
    window.removeEventListener("online", onOnline);
    document.removeEventListener("visibilitychange", onVisible);
    window.clearInterval(interval);
  };
}
