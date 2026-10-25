"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { StudentActivitySummary } from "@/engines/content";
import { getCachedActivities } from "@/lib/offline/cache";
import { prefetchActivitiesForOffline } from "@/lib/offline/sync";
import {
  clearStoredSession,
  getStoredSession,
  studentFetch,
  type StudentSession,
} from "@/lib/session/student-session";
import MorphButton from "../../components/morph-button";
import StudentHeader, { OfflineNotice } from "../../components/student-header";
import { USMFooter } from "../../components/usm-brand";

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
          const res = await studentFetch("/api/student/activities");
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
      <main className="bp-sky-page flex min-h-screen items-center justify-center">
        <p className="text-xl font-extrabold text-slate-600">Loading…</p>
      </main>
    );
  }

  const coverTints = [
    "bg-sky-50 ring-sky-100",
    "bg-amber-50 ring-amber-100",
    "bg-emerald-50 ring-emerald-100",
    "bg-violet-50 ring-violet-100",
    "bg-rose-50 ring-rose-100",
  ];

  return (
    <main className="bp-sky-page flex min-h-screen flex-col gap-5 px-4 pb-8 pt-2 md:px-8">
      <StudentHeader
        title="My activities"
        subtitle="Pick a picture to play"
        avatar={session.student.avatar}
        photoUrl={session.student.photoUrl}
        backHref="/home"
        trailing={
          activities && activities.length > 0 ? (
            <span className="bp-chip hidden bg-white/80 text-slate-600 shadow-sm sm:inline-flex">
              {activities.length} games
            </span>
          ) : undefined
        }
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        {offlineUsed && <OfflineNotice>Offline — these are your saved activities</OfflineNotice>}

        {error && (
          <p role="alert" className="bp-card p-5 text-center text-lg font-bold text-rose-600">
            {error}
          </p>
        )}

        {activities === null && !error && (
          <section className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6" aria-label="Loading activities">
            {[0, 1, 2, 3, 4, 5].map((key) => (
              <div key={key} className="bp-card flex min-h-56 animate-pulse flex-col items-center justify-center gap-4 p-5">
                <span className="h-20 w-20 rounded-2xl bg-slate-200/80" />
                <span className="h-4 w-24 rounded-full bg-slate-200/80" />
                <span className="h-12 w-28 rounded-full bg-slate-200/80" />
              </div>
            ))}
          </section>
        )}

        {activities !== null && activities.length === 0 && (
          <div className="bp-card bp-rise flex flex-col items-center gap-4 p-10 text-center">
            <span className="text-7xl" aria-hidden>
              🌤️
            </span>
            <p className="text-xl font-bold text-slate-600">
              Nothing here yet. Your teacher will add something soon!
            </p>
          </div>
        )}

        {activities !== null && activities.length > 0 && (
          <section className="bp-stagger grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
            {activities.map((activity, index) => (
              <article
                key={activity.assignmentId}
                className="bp-card bp-card-hover flex min-h-56 flex-col items-center justify-between gap-3 p-5 text-center md:min-h-64"
              >
                <div
                  className={`flex h-24 w-24 items-center justify-center rounded-[1.6rem] ring-4 md:h-28 md:w-28 ${
                    coverTints[index % coverTints.length]
                  }`}
                >
                  {activity.coverImageUrl ? (
                    <Image
                      src={activity.coverImageUrl}
                      alt=""
                      width={120}
                      height={120}
                      unoptimized
                      className="h-20 w-20 object-contain md:h-24 md:w-24"
                    />
                  ) : (
                    <span className="text-6xl" aria-hidden>
                      🧩
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-center gap-1">
                  <h2 className="text-base font-extrabold leading-tight text-slate-800">
                    {activity.titleEn}
                  </h2>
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
                </div>

                <MorphButton
                  variant={index % 2 === 0 ? "primary" : "mint"}
                  size="md"
                  onClick={() => router.push(`/home/activities/${activity.assignmentId}`)}
                  ariaLabel={`Play ${activity.titleEn}`}
                >
                  <span aria-hidden>▶</span> {activity.bestStars > 0 ? "Again" : "Play"}
                </MorphButton>
              </article>
            ))}
          </section>
        )}

        <USMFooter className="pt-2" />
      </div>
    </main>
  );
}
