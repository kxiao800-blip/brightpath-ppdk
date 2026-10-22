"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { avatarEmoji } from "@/lib/avatar";
import type { StudentActivitySummary } from "@/engines/content";
import { getCachedActivities } from "@/lib/offline/cache";
import { prefetchActivitiesForOffline } from "@/lib/offline/sync";
import {
  clearStoredSession,
  getStoredSession,
  type StudentSession,
} from "@/lib/session/student-session";

/**
 * My activities (T4.3 queue, F3 card list): icon cards, one tap to play.
 * Pictures carry the meaning so a child who cannot read can pick an activity.
 */
export default function ActivitiesPage() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null>(null);
  const [activities, setActivities] = useState<StudentActivitySummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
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
      if (stored.token) {
        try {
          const res = await fetch("/api/student/activities", {
            headers: { authorization: `Bearer ${stored.token}` },
          });
          if (res.status === 401 || res.status === 403) {
            clearStoredSession();
            router.replace("/");
            return;
          }
          if (res.ok) {
            const data = (await res.json()) as StudentActivitySummary[];
            if (cancelled) return;
            setActivities(data);
            // Download content + pictures so the next start works offline (T7.5).
            void prefetchActivitiesForOffline(data, stored.token);
            return;
          }
        } catch {
          // Offline: use the saved copy below.
        }
      }

      const cached = await getCachedActivities();
      if (cancelled) return;
      if (cached.length > 0) {
        setActivities(cached);
        setOfflineUsed(true);
      } else {
        setError("Can't reach the school server right now. Please try again.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-sky-100">
        <p className="text-xl font-semibold text-slate-700">Loading…</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col gap-6 bg-gradient-to-b from-sky-100 via-white to-violet-100 p-4 md:p-8">
      <header className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => router.push("/home")}
          aria-label="Back to home"
          className="flex min-h-16 min-w-16 items-center justify-center rounded-full bg-white/90 text-3xl text-slate-700 shadow active:scale-95"
        >
          <span aria-hidden>←</span>
        </button>
        <div className="flex items-center gap-3 rounded-3xl bg-white px-5 py-3 shadow">
          <span className="text-4xl" aria-hidden>
            {avatarEmoji(session.student.avatar)}
          </span>
          <span className="text-2xl font-bold text-slate-800">My activities</span>
        </div>
      </header>

      {offlineUsed && (
        <p className="flex items-center justify-center gap-2 rounded-full bg-amber-100 px-5 py-2 text-base font-bold text-amber-800">
          <span aria-hidden>📴</span>
          Offline — these are your saved activities
        </p>
      )}

      {error && (
        <p className="rounded-2xl bg-rose-50 p-4 text-center text-lg font-semibold text-rose-600">
          {error}
        </p>
      )}

      {activities === null && !error && (
        <p className="text-center text-xl font-semibold text-slate-600">Loading activities…</p>
      )}

      {activities !== null && activities.length === 0 && (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <span className="text-7xl" aria-hidden>
            🌤️
          </span>
          <p className="text-xl font-semibold text-slate-600">
            Nothing here yet. Your teacher will add something soon!
          </p>
        </div>
      )}

      {activities !== null && activities.length > 0 && (
        <section className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
          {activities.map((activity) => (
            <button
              key={activity.assignmentId}
              type="button"
              onClick={() => router.push(`/home/activities/${activity.assignmentId}`)}
              aria-label={`Play ${activity.titleEn}`}
              className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-[1.75rem] bg-white p-5 shadow-lg shadow-sky-900/10 transition active:scale-95 md:min-h-56"
            >
              {activity.coverImageUrl ? (
                <Image
                  src={activity.coverImageUrl}
                  alt=""
                  width={120}
                  height={120}
                  unoptimized
                  className="h-24 w-24 object-contain md:h-28 md:w-28"
                />
              ) : (
                <span className="text-6xl" aria-hidden>
                  🧩
                </span>
              )}
              <span className="text-center text-base font-bold text-slate-700">
                {activity.titleEn}
              </span>
              <span className="flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-2 text-sm font-bold text-emerald-700">
                <span aria-hidden>▶</span> Play
              </span>
              {activity.bestStars > 0 && (
                <span
                  className="flex items-center gap-0.5 text-lg"
                  aria-label={`${activity.bestStars} of 3 stars`}
                >
                  {[1, 2, 3].map((star) => (
                    <span
                      key={star}
                      aria-hidden
                      className={star <= activity.bestStars ? "" : "opacity-25 grayscale"}
                    >
                      ⭐
                    </span>
                  ))}
                </span>
              )}
            </button>
          ))}
        </section>
      )}
    </main>
  );
}
