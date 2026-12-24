import type { StudentActivityContent, StudentActivitySummary } from "@/engines/content";
import { getOfflineDb, type CachedActivity } from "@/lib/offline/db";

/**
 * Course + profile cache (T7.2/T7.5).
 *
 * Content is cached per assignment together with its revision, so a child who
 * answers offline keeps the exact version they saw (PRD F10). Lists and
 * progress snapshots let a cold start show real work with no network.
 */

const IDENTITY_KEY = "identity";
const ACTIVITIES_KEY = "activities";
const PROGRESS_KEY = "progress";

export interface CachedIdentity {
  displayName: string;
  avatar: string;
  photoUrl?: string | null;
}

export interface StudentProgressItemView {
  assignmentId: string;
  activityId: string;
  titleEn: string;
  titleMs: string | null;
  /** Learning area; absent in snapshots saved before it existed. */
  category?: string;
  engineType?: string;
  coverImageUrl: string | null;
  bestStars: number;
  completed: boolean;
}

export interface StudentProgressView {
  totalStars: number;
  completedCount: number;
  totalActivities: number;
  items: StudentProgressItemView[];
}

export async function cacheIdentity(identity: CachedIdentity): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  await db.snapshots.put({ key: IDENTITY_KEY, payload: identity, cachedAt: Date.now() });
}

export async function getCachedIdentity(): Promise<CachedIdentity | null> {
  const db = getOfflineDb();
  if (!db) return null;
  const row = await db.snapshots.get(IDENTITY_KEY);
  const value = row?.payload as Partial<CachedIdentity> | undefined;
  if (!value || typeof value.displayName !== "string" || typeof value.avatar !== "string") {
    return null;
  }
  return {
    displayName: value.displayName,
    avatar: value.avatar,
    photoUrl: typeof value.photoUrl === "string" ? value.photoUrl : null,
  };
}

export async function cacheActivities(list: StudentActivitySummary[]): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  await db.snapshots.put({ key: ACTIVITIES_KEY, payload: list, cachedAt: Date.now() });
}

export async function getCachedActivities(): Promise<StudentActivitySummary[]> {
  const db = getOfflineDb();
  if (!db) return [];
  const row = await db.snapshots.get(ACTIVITIES_KEY);
  return Array.isArray(row?.payload) ? (row.payload as StudentActivitySummary[]) : [];
}

export async function cacheActivityContent(content: StudentActivityContent): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  const entry: CachedActivity = {
    assignmentId: content.assignmentId,
    content,
    revision: content.revision,
    cachedAt: Date.now(),
  };
  await db.cachedActivities.put(entry);
}

export async function getCachedActivityContent(
  assignmentId: string,
): Promise<StudentActivityContent | null> {
  const db = getOfflineDb();
  if (!db) return null;
  const row = await db.cachedActivities.get(assignmentId);
  const content = row?.content as StudentActivityContent | undefined;
  if (!content || content.assignmentId !== assignmentId) return null;
  return content;
}

export async function cacheProgress(progress: StudentProgressView): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  await db.snapshots.put({ key: PROGRESS_KEY, payload: progress, cachedAt: Date.now() });
}

export async function getCachedProgress(): Promise<StudentProgressView | null> {
  const db = getOfflineDb();
  if (!db) return null;
  const row = await db.snapshots.get(PROGRESS_KEY);
  const value = row?.payload as Partial<StudentProgressView> | undefined;
  if (!value || !Array.isArray(value.items) || typeof value.totalStars !== "number") {
    return null;
  }
  return value as StudentProgressView;
}

/** Picture/audio URLs of a cached course, for the service worker to precache. */
export function contentAssetUrls(content: StudentActivityContent): string[] {
  const urls = new Set<string>();
  for (const item of content.items) {
    if (item.imageUrl && item.imageUrl.startsWith("/")) urls.add(item.imageUrl);
    if (item.audioUrl && item.audioUrl.startsWith("/")) urls.add(item.audioUrl);
  }
  return [...urls];
}

/**
 * Offline view of "My stars": server snapshot merged with local bests and
 * queued runs, using the same highest-star rule as the server (T5.3).
 * Returns null only when there is nothing cached at all.
 */
export function mergeOfflineProgress(
  server: StudentProgressView | null,
  fallbackList: StudentActivitySummary[],
  localBests: Record<string, number>,
): StudentProgressView | null {
  const baseItems: StudentProgressItemView[] = server
    ? server.items
    : fallbackList.map((activity) => ({
        assignmentId: activity.assignmentId,
        activityId: activity.activityId,
        titleEn: activity.titleEn,
        titleMs: activity.titleMs,
        category: activity.category,
        engineType: activity.engineType,
        coverImageUrl: activity.coverImageUrl,
        bestStars: activity.bestStars,
        completed: activity.bestStars > 0,
      }));

  if (baseItems.length === 0 && Object.keys(localBests).length === 0) {
    return server;
  }

  const items = baseItems.map((item) => {
    const best = Math.max(item.bestStars, localBests[item.assignmentId] ?? 0);
    return { ...item, bestStars: best, completed: best > 0 };
  });

  return {
    totalStars: items.reduce((sum, item) => sum + item.bestStars, 0),
    completedCount: items.filter((item) => item.completed).length,
    totalActivities: items.length,
    items,
  };
}

/** Removes every cached identity/course/queue entry (unbind or device reset). */
export async function clearOfflineData(): Promise<void> {
  const db = getOfflineDb();
  if (!db) return;
  await Promise.all([
    db.pendingResults.clear(),
    db.cachedActivities.clear(),
    db.snapshots.clear(),
    db.localBests.clear(),
  ]);
}
