import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StudentActivityContent, StudentActivitySummary } from "@/engines/content";
import {
  cacheActivities,
  cacheActivityContent,
  cacheIdentity,
  cacheProgress,
  clearOfflineData,
  contentAssetUrls,
  getCachedActivities,
  getCachedActivityContent,
  getCachedIdentity,
  getCachedProgress,
  mergeOfflineProgress,
  type StudentProgressView,
} from "@/lib/offline/cache";
import { loadListedActivity, prefetchActivitiesForOffline, previousActivityList } from "@/lib/offline/sync";
import { closeOfflineDb } from "@/lib/offline/db";
import {
  getLocalBests,
  listPendingResults,
  localBestIncludingPending,
  markPendingFailure,
  pendingStars,
  queueResult,
  raiseLocalBest,
} from "@/lib/offline/queue";

/**
 * T7.2 acceptance: a completed run is stored locally with its UUID and the
 * revision the child answered, duplicate enqueue is a no-op, failures back off,
 * and course/snapshot data survives an app restart (IndexedDB reopen).
 */

beforeEach(async () => {
  await clearOfflineData();
});

function queued(overrides: Partial<Parameters<typeof queueResult>[0]> = {}) {
  return {
    id: "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f",
    assignmentId: "assignment-1",
    activityRevision: 2,
    correctCount: 3,
    totalItems: 4,
    durationMs: 30_000,
    completedAt: "2026-10-22T10:00:00.000Z",
    ...overrides,
  };
}

function sampleContent(revision: number): StudentActivityContent {
  return {
    assignmentId: "assignment-1",
    activityId: "activity-1",
    titleEn: "Animals",
    titleMs: null,
    engineType: "PAIRING",
    revision,
    difficulty: "NORMAL",
    items: [
      {
        id: "prompt-1",
        kind: "PROMPT",
        groupId: "g1",
        order: 0,
        promptEn: "Cat",
        promptMs: null,
        imageUrl: "/gallery/cat.jpg",
        audioUrl: null,
        answerValue: null,
        isCorrect: false,
      },
      {
        id: "option-1",
        kind: "OPTION",
        groupId: "g1",
        order: 1,
        promptEn: null,
        promptMs: null,
        imageUrl: "/gallery/cat.jpg",
        audioUrl: null,
        answerValue: "cat",
        isCorrect: true,
      },
      {
        id: "option-2",
        kind: "OPTION",
        groupId: "g1",
        order: 2,
        promptEn: null,
        promptMs: null,
        imageUrl: "/gallery/dog.jpg",
        audioUrl: null,
        answerValue: "dog",
        isCorrect: false,
      },
    ],
  };
}

function sampleSummary(): StudentActivitySummary {
  return {
    assignmentId: "assignment-1",
    activityId: "activity-1",
    titleEn: "Animals",
    titleMs: null,
    engineType: "PAIRING",
    revision: 2,
    difficulty: "NORMAL",
    coverImageUrl: "/gallery/cat.jpg",
    bestStars: 1,
  };
}

function sampleProgress(): StudentProgressView {
  return {
    totalStars: 1,
    completedCount: 1,
    totalActivities: 1,
    items: [
      {
        assignmentId: "assignment-1",
        activityId: "activity-1",
        titleEn: "Animals",
        titleMs: null,
        coverImageUrl: "/gallery/cat.jpg",
        bestStars: 1,
        completed: true,
      },
    ],
  };
}

describe("pending result queue (T7.2)", () => {
  it("stores a run with UUID, revision and completion time", async () => {
    await queueResult(queued());
    const rows = await listPendingResults();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f",
      assignmentId: "assignment-1",
      activityRevision: 2,
      completedAt: "2026-10-22T10:00:00.000Z",
      attempts: 0,
      nextAttemptAt: 0,
    });
  });

  it("keeps the queue across an app restart (database reopen)", async () => {
    await queueResult(queued());
    closeOfflineDb();

    const rows = await listPendingResults();
    expect(rows).toHaveLength(1);
  });

  it("ignores a second enqueue of the same UUID (retry-safe)", async () => {
    await queueResult(queued());
    await queueResult(queued({ correctCount: 1 }));
    const rows = await listPendingResults();
    expect(rows).toHaveLength(1);
    expect(rows[0].correctCount).toBe(3);
  });

  it("preserves the highest local reward and first completion across concurrent writes", async () => {
    await Promise.all([raiseLocalBest("assignment-1", 3), raiseLocalBest("assignment-1", 1)]);
    expect(await getLocalBests()).toEqual({ "assignment-1": 3 });
    await Promise.all([queueResult(queued()), queueResult(queued({ correctCount: 1 }))]);
    expect(await listPendingResults()).toMatchObject([{ correctCount: 3 }]);
  });

  it("backs off on transient failure without losing the run", async () => {
    await queueResult(queued());
    const before = Date.now();
    await markPendingFailure(queued().id, "network unreachable");

    const [row] = await listPendingResults();
    expect(row.attempts).toBe(1);
    expect(row.lastError).toContain("network");
    expect(row.nextAttemptAt).toBeGreaterThan(before);

    await markPendingFailure(queued().id, "network unreachable");
    const [second] = await listPendingResults();
    expect(second.attempts).toBe(2);
    expect(second.nextAttemptAt).toBeGreaterThan(row.nextAttemptAt);
  });

  it("computes stars with the server rule", async () => {
    await queueResult(queued({ correctCount: 4, totalItems: 4 }));
    const [row] = await listPendingResults();
    expect(pendingStars(row)).toBe(3);
  });
});

describe("local best stars (T5.3/T7.2)", () => {
  it("only rises and includes unsynced runs", async () => {
    await raiseLocalBest("assignment-1", 2);
    await raiseLocalBest("assignment-1", 1);
    expect(await getLocalBests()).toEqual({ "assignment-1": 2 });

    await queueResult(queued({ correctCount: 4, totalItems: 4 }));
    expect(await localBestIncludingPending()).toEqual({ "assignment-1": 3 });
  });
});

describe("course and snapshot cache (T7.5)", () => {
  it("stores content with the answered revision and replaces it on refresh", async () => {
    await cacheActivityContent(sampleContent(2));
    expect((await getCachedActivityContent("assignment-1"))?.revision).toBe(2);

    await cacheActivityContent(sampleContent(3));
    expect((await getCachedActivityContent("assignment-1"))?.revision).toBe(3);
    expect(await getCachedActivityContent("unknown")).toBeNull();
  });

  it("round-trips the activity list, progress and student identity", async () => {
    await cacheActivities([sampleSummary()]);
    await cacheProgress(sampleProgress());
    await cacheIdentity({ displayName: "Maya", avatar: "fox" });

    expect(await getCachedActivities()).toEqual([sampleSummary()]);
    expect((await getCachedProgress())?.totalStars).toBe(1);
    expect(await getCachedIdentity()).toEqual({
      displayName: "Maya",
      avatar: "fox",
      photoUrl: null,
    });
  });

  it("collects unique course picture URLs for the service worker", () => {
    expect(contentAssetUrls(sampleContent(1)).sort()).toEqual([
      "/gallery/cat.jpg",
      "/gallery/dog.jpg",
    ]);
  });
});

describe("offline star total (T5.3)", () => {
  it("uses the highest of server, local best and pending runs", () => {
    const merged = mergeOfflineProgress(sampleProgress(), [], { "assignment-1": 3 });
    expect(merged?.totalStars).toBe(3);
    expect(merged?.items[0].bestStars).toBe(3);
    expect(merged?.completedCount).toBe(1);
  });

  it("builds a view from the cached list when no progress snapshot exists", () => {
    const merged = mergeOfflineProgress(null, [sampleSummary()], {});
    expect(merged?.totalStars).toBe(1);
    expect(merged?.items).toHaveLength(1);
  });

  it("exposes no score percentages (child-facing view only)", () => {
    const merged = mergeOfflineProgress(null, [sampleSummary()], {});
    expect(Object.keys(merged ?? {})).toEqual([
      "totalStars",
      "completedCount",
      "totalActivities",
      "items",
    ]);
  });
});

describe("offline course updates", () => {
  it("downloads the suggested activity first without reordering the student's list", async () => {
    const list = [3, 2, 0].map((bestStars, index) => ({
      ...sampleSummary(), assignmentId: "pack-" + index, bestStars,
    }));
    const request = vi.fn(async (url: string) =>
      Response.json({ ...sampleContent(2), assignmentId: url.split("/").pop() }),
    );
    vi.stubGlobal("fetch", request);
    try {
      await prefetchActivitiesForOffline(list, "student");
      expect(request.mock.calls[0][0]).toBe("/api/student/activities/pack-2");
      expect((await getCachedActivities()).map((item) => item.bestStars)).toEqual([3, 2, 0]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shares downloads with the player only for a fresh list in the same session", async () => {
    const summary = sampleSummary();
    const content = sampleContent(summary.revision);
    const request = vi.fn(async () => Response.json(content));
    vi.stubGlobal("fetch", request);
    const now = Date.now();
    try {
      const background = prefetchActivitiesForOffline([summary], "student");
      expect(await loadListedActivity(summary.assignmentId, "student")).toEqual(content);
      await background;
      expect(await loadListedActivity(summary.assignmentId, "student")).toEqual(content);
      expect(await loadListedActivity(summary.assignmentId, "different")).toBeNull();
      expect(await loadListedActivity("unlisted", "student")).toBeNull();
      vi.spyOn(Date, "now").mockReturnValue(now + 61_000);
      expect(previousActivityList("student")).toEqual([summary]);
      expect(previousActivityList("different")).toBeNull();
      expect(await loadListedActivity(summary.assignmentId, "student")).toBeNull();
      expect(request).toHaveBeenCalledTimes(1);
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it("reuses a course until its revision or assigned difficulty changes", async () => {
    const summary = sampleSummary();
    const fetchMock = vi.fn().mockImplementation(async () =>
      Response.json({ ...sampleContent(summary.revision), difficulty: summary.difficulty }),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      await prefetchActivitiesForOffline([summary], "token");
      await prefetchActivitiesForOffline([{ ...summary, bestStars: 3 }], "token");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect((await getCachedActivities())[0].bestStars).toBe(3);

      summary.revision++;
      await prefetchActivitiesForOffline([summary], "token");
      summary.difficulty = "EASY";
      await prefetchActivitiesForOffline([summary], "token");
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(await getCachedActivityContent(summary.assignmentId)).toMatchObject({
        revision: 3,
        difficulty: "EASY",
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
