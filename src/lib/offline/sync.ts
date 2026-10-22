import type { StudentActivityContent, StudentActivitySummary } from "@/engines/content";
import { clearDeviceToken } from "@/lib/offline/device-token";
import {
  cacheActivities,
  cacheActivityContent,
  cacheProgress,
  clearOfflineData,
  contentAssetUrls,
  type StudentProgressView,
} from "@/lib/offline/cache";
import {
  deletePendingResult,
  listPendingResults,
  markPendingFailure,
  pendingResultCount,
} from "@/lib/offline/queue";
import {
  clearStoredSession,
  getStoredSession,
  resolveAndStoreSession,
} from "@/lib/session/student-session";

/**
 * Sync client (T7.3 / PRD §8).
 *
 * Triggers: app start, "online", tab visibility, plus a 60 s poll. A
 * navigator.locks lock keeps two tabs from uploading the same queue entries.
 * Transient failures back off exponentially; permanent rejections (400/404/
 * 409) are dropped so one bad record can never block the rest. When the
 * server confirms the device is unbound, syncing stops and local identity is
 * wiped (PRD F9).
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

/**
 * Uploads every ready queued result with the given student token.
 * Exported for tests and for callers that already hold a fresh session.
 */
export async function drainPendingResults(token: string): Promise<DrainOutcome> {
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
      res = await fetch("/api/student/results", {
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
          syncedFrom: "OFFLINE_SYNC",
        }),
      });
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

    // Permanent rejection: the record can never be accepted, drop it.
    await deletePendingResult(item.id);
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

async function wipeAfterUnbind(): Promise<void> {
  clearStoredSession();
  await clearDeviceToken().catch(() => undefined);
  await clearOfflineData().catch(() => undefined);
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

async function performSync(): Promise<SyncSummary> {
  let session = getStoredSession();
  if (!session) {
    // Not signed in (e.g. teacher pages): nothing to upload.
    return { status: "ok", synced: 0, remaining: await pendingResultCount() };
  }

  if (!session.token || session.expiresAt < Date.now() + SESSION_REFRESH_MARGIN_MS) {
    const outcome = await resolveAndStoreSession();
    if (outcome.status === "unbound") {
      await wipeAfterUnbind();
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

  let outcome = await drainPendingResults(session.token);

  if (outcome.unbound) {
    // An expired JWT also answers 401: re-resolve before declaring unbind.
    const retry = await resolveAndStoreSession();
    if (retry.status === "ok") {
      outcome = await drainPendingResults(retry.session.token as string);
    } else if (retry.status === "unbound") {
      await wipeAfterUnbind();
      return { status: "unbound", synced: 0, remaining: 0 };
    } else {
      return { status: "offline", synced: 0, remaining: outcome.remaining };
    }
  }

  if (outcome.unbound) {
    await wipeAfterUnbind();
    return { status: "unbound", synced: 0, remaining: 0 };
  }

  if (outcome.synced > 0 || !outcome.networkFailed) {
    await refreshProgressSnapshot(session.token);
  }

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
export async function syncPendingResults(): Promise<SyncSummary> {
  const locks = getLocks();
  const remaining = await pendingResultCount();

  if (!locks) return performSync();

  const summary = await locks.request(
    "brightpath-offline-sync",
    { ifAvailable: true },
    async (lock) => (lock ? performSync() : busySummary(remaining)),
  );
  return summary ?? busySummary(remaining);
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

/**
 * Downloads every assigned course plus its pictures/audio (T7.5). Runs after
 * an online list load, so the child can start offline next time.
 */
export async function prefetchActivitiesForOffline(
  list: StudentActivitySummary[],
  token: string,
): Promise<void> {
  await cacheActivities(list);

  const assetUrls = new Set<string>();
  for (const summary of list) {
    try {
      const res = await fetch(`/api/student/activities/${summary.assignmentId}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) continue;
      const content = (await res.json()) as StudentActivityContent;
      await cacheActivityContent(content);
      for (const url of contentAssetUrls(content)) assetUrls.add(url);
    } catch {
      // Offline mid-download: keep what we already cached.
      break;
    }
  }

  if (assetUrls.size > 0) await cacheUrlsInServiceWorker([...assetUrls]);
}

/** Asks the service worker to precache picture/audio assets (T7.5). */
export async function cacheUrlsInServiceWorker(urls: string[]): Promise<void> {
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

  const onOnline = () => run();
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
