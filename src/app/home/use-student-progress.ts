"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  cacheProgress,
  getCachedActivities,
  getCachedProgress,
  mergeOfflineProgress,
  type StudentProgressView,
} from "@/lib/offline/cache";
import { localBestIncludingPending } from "@/lib/offline/queue";
import {
  clearStoredSession,
  getStoredSession,
  studentFetch,
  type StudentSession,
} from "@/lib/session/student-session";

import type { StudentActivitySummary } from "@/engines/content";
import { prefetchActivitiesForOffline, previousActivityList } from "@/lib/offline/sync";

// A child may tap Play while Home is still loading the same assignments.
let pending: { token: string; request: Promise<StudentActivitySummary[] | null> } | undefined;

function refreshActivities(token: string) {
  if (pending?.token === token) return pending.request;
  const request = studentFetch("/api/student/activities").then(async (res) => {
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) throw new Error("Activity list unavailable");
    const list = await res.json() as StudentActivitySummary[];
    if (getStoredSession()?.token === token) {
      void prefetchActivitiesForOffline(list, token).catch(() => undefined);
    }
    return list;
  }).finally(() => {
    if (pending?.request === request) pending = undefined;
  });
  pending = { token, request };
  return request;
}

export function useStudentProgress() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null>(null);
  const [activities, setActivities] = useState<StudentActivitySummary[] | null>(null);
  const [progress, setProgress] = useState<StudentProgressView | null>(null);
  const [error, setError] = useState(false);
  const [offlineUsed, setOfflineUsed] = useState(false);

  useEffect(() => {
    const stored = getStoredSession();
    if (!stored) {
      router.replace("/");
      return;
    }
    setSession(stored);

    let cancelled = false;
    const previous = stored.token ? previousActivityList(stored.token) : null;
    const bests = localBestIncludingPending().catch(() => ({} as Record<string, number>));
    function show(list: StudentActivitySummary[], stars: Record<string, number>) {
      setActivities(list.map((item) => ({
        ...item, bestStars: Math.max(item.bestStars, stars[item.assignmentId] ?? 0),
      })));
      const view = mergeOfflineProgress(null, list, stars) ?? {
        items: [], totalStars: 0, completedCount: 0, totalActivities: 0,
      };
      setProgress(view);
      return view;
    }
    let refreshed = false;
    if (previous) {
      show(previous, {});
      void bests.then((stars) => {
        if (!cancelled && !refreshed) show(previous, stars);
      });
    }

    void (async () => {
      if (stored.token) {
        try {
          const [list, stars] = await Promise.all([refreshActivities(stored.token), bests]);
          if (cancelled) return;
          if (!list) {
            clearStoredSession();
            router.replace("/");
            return;
          }
          refreshed = true;
          const view = show(list, stars);
          void cacheProgress(view).catch(() => undefined);
          return;
        } catch {
          // Fall back to this tablet's saved work.
        }
      }
      const [list, snapshot, stars] = await Promise.all([
        previous ?? getCachedActivities(), getCachedProgress(), bests,
      ]);
      if (cancelled) return;
      refreshed = true;
      if (list.length || previous) show(list, stars);
      const merged = mergeOfflineProgress(snapshot, list, stars);
      if (merged) setProgress(merged);
      if (!list.length && !previous && !merged) setError(true);
      if (!list.length && merged) setActivities([]);
      setOfflineUsed(true);
    })().catch(() => { if (!cancelled) setError(true); });

    return () => { cancelled = true; };
  }, [router]);

  useEffect(() => {
    // Warm only the first few routes so a large library cannot flood the network.
    for (const item of activities?.slice(0, 4) ?? []) {
      router.prefetch(`/home/activities/${item.assignmentId}`);
    }
  }, [activities, router]);

  return { session, activities, progress, error, offlineUsed };
}
