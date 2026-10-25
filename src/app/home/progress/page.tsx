"use client";

import Image from "next/image";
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
import MorphButton from "../../components/morph-button";
import StudentHeader, { OfflineNotice } from "../../components/student-header";
import { USMFooter } from "../../components/usm-brand";

/**
 * My progress (T5.4, PRD F6): a star total and one badge per content pack.
 * Deliberately shows no percentages or scores — badges and stars only.
 */
export default function ProgressPage() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null>(null);
  const [progress, setProgress] = useState<StudentProgressView | null>(null);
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
      else setError("Can't reach the school server right now. Please try again.");
      setOfflineUsed(!online);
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

  const finished = progress ? progress.completedCount === progress.totalActivities : false;

  return (
    <main className="bp-sky-page flex min-h-screen flex-col gap-5 px-4 pb-8 pt-2 md:px-8">
      <StudentHeader
        title="My stars"
        subtitle="Every star is yours to keep"
        avatar={session.student.avatar}
        photoUrl={session.student.photoUrl}
        backHref="/home"
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        {offlineUsed && <OfflineNotice>Offline — stars saved on this tablet</OfflineNotice>}

        {error && (
          <p role="alert" className="bp-card p-5 text-center text-lg font-bold text-rose-600">
            {error}
          </p>
        )}

        {progress && (
          <>
            <section className="bp-card bp-rise relative overflow-hidden p-6 md:p-8">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(360px_180px_at_85%_10%,#fef3c7,transparent_70%)]"
              />
              <div className="relative flex flex-col items-center gap-3 text-center">
                <span className="animate-pop text-7xl" aria-hidden>
                  {finished ? "🏆" : "⭐"}
                </span>
                <span className="text-6xl font-extrabold leading-none text-amber-500 md:text-7xl">
                  {progress.totalStars}
                </span>
                <span className="text-lg font-extrabold text-slate-600">
                  {progress.totalStars === 1 ? "star collected" : "stars collected"}
                </span>
                <span className="bp-chip bg-emerald-100 text-emerald-800">
                  {progress.completedCount} of {progress.totalActivities} activities finished
                </span>
              </div>
            </section>

            {progress.items.length === 0 ? (
              <div className="bp-card bp-rise flex flex-col items-center gap-4 p-10 text-center">
                <span className="text-6xl" aria-hidden>
                  🌱
                </span>
                <p className="text-xl font-bold text-slate-600">
                  Your badges will grow here. Ask your teacher for an activity!
                </p>
              </div>
            ) : (
              <section className="bp-stagger grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
                {progress.items.map((item) => (
                  <article
                    key={item.assignmentId}
                    className="bp-card bp-card-hover flex min-h-56 flex-col items-center justify-between gap-2 p-4 text-center"
                  >
                    <span
                      className={`flex h-24 w-24 items-center justify-center rounded-full ${
                        item.completed
                          ? "bg-amber-100 ring-8 ring-amber-300"
                          : "bg-slate-100 ring-4 ring-slate-200"
                      }`}
                    >
                      {item.coverImageUrl ? (
                        <Image
                          src={item.coverImageUrl}
                          alt=""
                          width={80}
                          height={80}
                          unoptimized
                          className={`h-16 w-16 object-contain ${item.completed ? "" : "opacity-50 grayscale"}`}
                        />
                      ) : (
                        <span className="text-4xl" aria-hidden>
                          🧩
                        </span>
                      )}
                    </span>
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-center text-sm font-extrabold leading-tight text-slate-800">
                        {item.titleEn}
                      </span>
                      <span className="flex items-center gap-0.5 text-base" aria-hidden>
                        {[1, 2, 3].map((star) => (
                          <span
                            key={star}
                            className={star <= item.bestStars ? "" : "opacity-20 grayscale"}
                          >
                            ⭐
                          </span>
                        ))}
                      </span>
                    </div>
                    <MorphButton
                      variant={item.completed ? "sun" : "ghost"}
                      size="md"
                      onClick={() => router.push(`/home/activities/${item.assignmentId}`)}
                      ariaLabel={
                        item.completed
                          ? `${item.titleEn}: ${item.bestStars} of 3 stars. Play again`
                          : `${item.titleEn}: not finished yet. Play`
                      }
                    >
                      {item.completed ? "Again" : "Play"}
                    </MorphButton>
                  </article>
                ))}
              </section>
            )}
          </>
        )}

        {!progress && !error && (
          <p className="py-10 text-center text-xl font-extrabold text-slate-600">
            Loading your stars…
          </p>
        )}

        <USMFooter className="pt-2" />
      </div>
    </main>
  );
}
