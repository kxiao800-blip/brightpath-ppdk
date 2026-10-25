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
import AvatarPhoto from "../components/avatar-photo";
import LeaveTablet from "../components/leave-tablet";
import MorphButton from "../components/morph-button";
import { USMBrand, USMFooter } from "../components/usm-brand";

/**
 * Student home (F3, T5.1): exactly two picture-first actions, each far larger
 * than the 64px touch minimum. The star count comes from the server and is
 * the same authoritative number the teacher dashboard uses (PRD §9.1).
 */
export default function HomePage() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null>(null);
  const [ready, setReady] = useState(false);
  const [totalStars, setTotalStars] = useState<number | null>(null);
  const [offlineUsed, setOfflineUsed] = useState(false);

  useEffect(() => {
    const stored = getStoredSession();
    if (!stored) {
      router.replace("/");
      return;
    }
    setSession(stored);
    setReady(true);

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
          // Offline: fall through to the cached snapshot (T7.2/T7.5).
        }
      }

      const [fallbackList, localBests] = await Promise.all([
        getCachedActivities(),
        localBestIncludingPending(),
      ]);
      if (cancelled) return;
      const merged = mergeOfflineProgress(serverProgress, fallbackList, localBests);
      setTotalStars(merged ? merged.totalStars : null);
      setOfflineUsed(!online);
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!ready || !session) {
    return (
      <main className="bp-sky-page flex min-h-screen items-center justify-center">
        <p className="text-xl font-extrabold text-slate-600">Loading…</p>
      </main>
    );
  }

  return (
    <main className="bp-sky-page min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="flex items-center justify-between gap-4">
          <USMBrand compact />
          <div className="flex items-center gap-2">
            <span className="bp-chip bg-white/80 text-slate-600 shadow-sm">
              <span aria-hidden>🎒</span> My space
            </span>
            <LeaveTablet studentName={session.student.displayName} />
          </div>
        </header>

        <section className="bp-card bp-rise flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
          <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[2rem] bg-amber-50 text-6xl ring-4 ring-amber-200">
            <AvatarPhoto
              avatar={session.student.avatar}
              photoUrl={session.student.photoUrl}
              emojiClassName="text-6xl"
            />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-3xl font-extrabold tracking-tight text-slate-800">
              Hi, {session.student.displayName}!
            </h1>
            <p className="mt-1 text-lg font-medium text-slate-500">
              What would you like to do today?
            </p>
          </div>
          <span
            aria-label={totalStars === null ? "Star count loading" : `${totalStars} stars`}
            className="bp-chip bg-amber-100 px-5 py-2 text-lg text-amber-800"
          >
            <span aria-hidden>⭐</span>
            <span className="text-3xl font-extrabold">{totalStars === null ? "—" : totalStars}</span>
          </span>
        </section>

        {offlineUsed && (
          <p className="bp-banner flex items-center justify-center gap-2 rounded-full bg-amber-100 px-5 py-2 text-base font-bold text-amber-800">
            <span aria-hidden>📴</span>
            Offline — showing your saved work
          </p>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <section className="bp-card bp-card-hover bp-rise flex min-h-72 flex-col items-center justify-center gap-3 p-7 text-center">
            <span className="bp-float text-7xl" aria-hidden>
              🎮
            </span>
            <h2 className="text-2xl font-extrabold text-slate-800">My activities</h2>
            <p className="text-base font-semibold text-slate-500">
              Pictures, words, sounds and puzzles
            </p>
            <MorphButton
              variant="primary"
              onClick={() => router.push("/home/activities")}
              ariaLabel="Open my activities"
            >
              <span aria-hidden>▶</span> Play
            </MorphButton>
          </section>

          <section className="bp-card bp-card-hover bp-rise flex min-h-72 flex-col items-center justify-center gap-3 p-7 text-center">
            <span className="bp-float-slow text-7xl" aria-hidden>
              ⭐
            </span>
            <h2 className="text-2xl font-extrabold text-slate-800">My stars</h2>
            <p className="text-base font-semibold text-slate-500">
              {totalStars === null
                ? "See the badges you have collected"
                : `${totalStars} ${totalStars === 1 ? "star" : "stars"} collected`}
            </p>
            <MorphButton
              variant="sun"
              onClick={() => router.push("/home/progress")}
              ariaLabel="Open my stars"
            >
              <span aria-hidden>👀</span> See my stars
            </MorphButton>
          </section>
        </div>

        {/* Signing out needs a teacher (LeaveTablet in the header above). */}
        <USMFooter className="pb-4 pt-2" />
      </div>
    </main>
  );
}
