import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearOfflineData } from "@/lib/offline/cache";
import {
  listPendingResults,
  markPendingFailure,
  queueResult,
  retryAllNow,
  syncCounts,
  syncStateOf,
} from "@/lib/offline/queue";
import { drainPendingResults, syncPendingResults } from "@/lib/offline/sync";
import * as session from "@/lib/session/student-session";

/**
 * T7.3/T7.4 client side: queued runs are uploaded with their UUID and the
 * OFFLINE_SYNC label; transient failures stay queued with exponential backoff;
 * an unbound device (401) stops the drain; a refused record is kept as
 * "Sync Failed" and cannot block the rest.
 */

const UUID_A = "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
const UUID_B = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

function queueOne(id = UUID_A, overrides: Record<string, unknown> = {}) {
  return queueResult({
    id,
    assignmentId: "assignment-1",
    activityRevision: 4,
    correctCount: 3,
    totalItems: 4,
    durationMs: 12_000,
    completedAt: "2026-10-22T10:00:00.000Z",
    ...overrides,
  });
}

function okResponse(): Response {
  return new Response(
    JSON.stringify({ resultId: UUID_A, stars: 2, bestStars: 2, totalStars: 2, duplicate: false }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

beforeEach(async () => {
  await clearOfflineData();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("drainPendingResults (T7.3/T7.4)", () => {
  it("uploads queued runs with the UUID, revision and OFFLINE_SYNC label", async () => {
    await queueOne();
    const fetchMock = vi.fn().mockResolvedValue(okResponse());
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await drainPendingResults("token-123");
    expect(outcome).toMatchObject({ synced: 1, rejected: 0, remaining: 0, unbound: false });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/student/results");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer token-123");
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body).toMatchObject({
      resultId: UUID_A,
      assignmentId: "assignment-1",
      activityRevision: 4,
      correctCount: 3,
      totalItems: 4,
      completedAt: "2026-10-22T10:00:00.000Z",
      syncedFrom: "OFFLINE_SYNC",
    });

    expect(await listPendingResults()).toHaveLength(0);
  });

  it("stops and reports unbound on 401 without deleting queued work", async () => {
    await queueOne();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 401 })));

    const outcome = await drainPendingResults("expired");
    expect(outcome.unbound).toBe(true);
    expect(outcome.remaining).toBe(1);
    expect(await listPendingResults()).toHaveLength(1);
  });

  it("keeps a refused record as Sync Failed while the others go through", async () => {
    await queueOne(UUID_A);
    await queueOne(UUID_B);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 400 }))
      .mockResolvedValueOnce(okResponse());
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await drainPendingResults("token");
    expect(outcome).toMatchObject({ synced: 1, rejected: 1, remaining: 1 });
    const kept = await listPendingResults();
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ rejected: true, correctCount: 3, totalItems: 4 });
    expect(await syncCounts()).toEqual({ pending: 0, failed: 1 });
    expect(await syncStateOf(kept[0].id)).toBe("Sync Failed");
    expect(await syncStateOf(kept[0].id === UUID_A ? UUID_B : UUID_A)).toBe("Synced");
  });

  it("does not resend a refused record until an adult retries, then clears it", async () => {
    await queueOne();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 404 }))
      .mockResolvedValueOnce(okResponse());
    vi.stubGlobal("fetch", fetchMock);

    await drainPendingResults("token");
    await drainPendingResults("token");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await retryAllNow();
    const outcome = await drainPendingResults("token");
    expect(outcome).toMatchObject({ synced: 1, remaining: 0 });
    expect(await syncStateOf(UUID_A)).toBe("Synced");
  });

  it("moves a run from Pending Sync to Synced after reconnecting", async () => {
    await queueOne();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await drainPendingResults("token");
    expect(await syncStateOf(UUID_A)).toBe("Pending Sync");

    await retryAllNow();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okResponse()));
    await drainPendingResults("token");
    expect(await syncStateOf(UUID_A)).toBe("Synced");
  });

  it("treats 429 as a pause, not as a refusal", async () => {
    await queueOne();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 429 })));
    const outcome = await drainPendingResults("token");
    expect(outcome).toMatchObject({ rejected: 0, networkFailed: true, remaining: 1 });
    expect(await syncStateOf(UUID_A)).toBe("Pending Sync");
  });

  it("keeps the run and backs off when the network is unavailable", async () => {
    await queueOne();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const outcome = await drainPendingResults("token");
    expect(outcome.networkFailed).toBe(true);
    expect(outcome.remaining).toBe(1);

    const [row] = await listPendingResults();
    expect(row.attempts).toBe(1);
    expect(row.nextAttemptAt).toBeGreaterThan(Date.now());
  });

  it("skips items still inside their backoff window", async () => {
    await queueOne();
    await markPendingFailure(UUID_A, "server error 500");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const outcome = await drainPendingResults("token");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(outcome.synced).toBe(0);
    expect(outcome.remaining).toBe(1);
  });

  it("processes every ready item in one pass", async () => {
    await queueOne(UUID_A);
    await queueOne(UUID_B, { assignmentId: "assignment-2" });
    const fetchMock = vi.fn().mockResolvedValue(okResponse());
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await drainPendingResults("token");
    expect(outcome.synced).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(outcome.remaining).toBe(0);
  });
});

describe("student sync after sign-in", () => {
  beforeEach(() => {
    const stored = {
      token: "first",
      expiresAt: Date.now() + 300_000,
      student: { displayName: "Test child", avatar: "cat" },
    };
    vi.spyOn(session, "getStoredSession").mockReturnValue(stored);
    vi.spyOn(session, "resolveAndStoreSession").mockResolvedValue({
      status: "ok",
      session: { ...stored, token: "refreshed" },
    });
  });

  it("marks only the just-finished run online and keeps the count across a session retry", async () => {
    await queueOne(UUID_A);
    await queueOne(UUID_B);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(okResponse())
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(okResponse())
      .mockResolvedValueOnce(Response.json({ items: [], totalStars: 0 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await syncPendingResults(UUID_B)).toEqual({ status: "ok", synced: 2, remaining: 0 });
    for (const [, init] of fetchMock.mock.calls.slice(0, 3)) {
      const body = JSON.parse(init.body);
      expect(body.syncedFrom).toBe(body.resultId === UUID_B ? "ONLINE" : "OFFLINE_SYNC");
    }
    expect(fetchMock).toHaveBeenLastCalledWith("/api/student/progress", {
      headers: { authorization: "Bearer refreshed" },
    });
  });

  it("retains work when results still return 401 after the device resolves successfully", async () => {
    await queueOne();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    expect(await syncPendingResults()).toMatchObject({ status: "offline", remaining: 1 });
    expect(await syncStateOf(UUID_A)).toBe("Pending Sync");
  });

  it("skips network requests during an idle poll", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await syncPendingResults();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
