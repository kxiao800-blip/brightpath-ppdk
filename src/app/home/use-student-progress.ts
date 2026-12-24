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

export function useStudentProgress() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null>(null);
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
    void (async () => {
      let serverProgress: StudentProgressView | null = await getCachedProgress();
      let online = false;

      if (stored.token) {
        try {
          const res = await studentFetch("/api/student/progress");
          if (res.status === 401 || res.status === 403) {
            clearStoredSession();
            router.replace("/");
            return;
          }
          if (res.ok) {
            const data = (await res.json()) as StudentProgressView;
            serverProgress = data;
            online = true;
            await cacheProgress(data);
          }
        } catch {
          // Offline: use cached stars below.
        }
      }

      const [fallbackList, localBests] = await Promise.all([
        getCachedActivities(),
        localBestIncludingPending(),
      ]);
      if (cancelled) return;
      const merged = mergeOfflineProgress(serverProgress, fallbackList, localBests);
      if (merged) setProgress(merged);
      else setError(true);
      setOfflineUsed(!online);
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return { session, progress, error, offlineUsed };
}
