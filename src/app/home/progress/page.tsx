"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { avatarEmoji } from "@/lib/avatar";
import {
  clearStoredSession,
  getStoredSession,
  type StudentSession,
} from "@/lib/session/student-session";

interface ProgressItem {
  assignmentId: string;
  activityId: string;
  titleEn: string;
  titleMs: string | null;
  coverImageUrl: string | null;
  bestStars: number;
  completed: boolean;
}

interface Progress {
  totalStars: number;
  completedCount: number;
  totalActivities: number;
  items: ProgressItem[];
}

/**
 * My progress (T5.4, PRD F6): a star total and one badge per content pack.
 * Deliberately shows no percentages or scores — badges and stars only.
 */
export default function ProgressPage() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = getStoredSession();
    if (!stored) {
      router.replace("/");
      return;
    }
    setSession(stored);

    let cancelled = false;
    fetch("/api/student/progress", {
      headers: { authorization: `Bearer ${stored.token}` },
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          clearStoredSession();
          router.replace("/");
          return;
        }
        if (!res.ok) {
          if (!cancelled) setError("We could not load your stars. Please try again.");
          return;
        }
        const data = (await res.json()) as Progress;
        if (!cancelled) setProgress(data);
      })
      .catch(() => {
        if (!cancelled) setError("Can't reach the school server right now.");
      });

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
    <main className="flex min-h-screen flex-col gap-6 bg-gradient-to-b from-amber-50 via-white to-sky-100 p-4 md:p-8">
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
          <span className="text-2xl font-bold text-slate-800">My stars</span>
        </div>
      </header>

      {error && (
        <p className="rounded-2xl bg-rose-50 p-4 text-center text-lg font-semibold text-rose-600">
          {error}
        </p>
      )}

      {progress && (
        <>
          <section
            className="flex flex-col items-center gap-2 rounded-[2rem] bg-white py-8 shadow-lg shadow-amber-900/10"
            aria-label={`${progress.totalStars} stars collected`}
          >
            <span className="animate-pop text-7xl" aria-hidden>
              ⭐
            </span>
            <span className="text-6xl font-extrabold text-amber-500">{progress.totalStars}</span>
            <span className="text-lg font-bold text-slate-600">
              {progress.totalStars === 1 ? "star collected" : "stars collected"}
            </span>
            <span className="text-sm font-semibold text-slate-500">
              {progress.completedCount} of {progress.totalActivities} activities finished
            </span>
          </section>

          {progress.items.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-10 text-center">
              <span className="text-6xl" aria-hidden>
                🌱
              </span>
              <p className="text-xl font-semibold text-slate-600">
                Your badges will grow here. Ask your teacher for an activity!
              </p>
            </div>
          ) : (
            <section className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
              {progress.items.map((item) => (
                <button
                  key={item.assignmentId}
                  type="button"
                  onClick={() => router.push(`/home/activities/${item.assignmentId}`)}
                  aria-label={
                    item.completed
                      ? `${item.titleEn}: ${item.bestStars} of 3 stars. Play again`
                      : `${item.titleEn}: not finished yet. Play`
                  }
                  className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-[1.75rem] bg-white p-4 shadow-lg shadow-sky-900/10 transition active:scale-95"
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
                  <span className="text-center text-sm font-bold text-slate-700">
                    {item.titleEn}
                  </span>
                  <span
                    className="flex items-center gap-0.5 text-base"
                    aria-hidden
                  >
                    {[1, 2, 3].map((star) => (
                      <span
                        key={star}
                        className={star <= item.bestStars ? "" : "opacity-25 grayscale"}
                      >
                        ⭐
                      </span>
                    ))}
                  </span>
                </button>
              ))}
            </section>
          )}
        </>
      )}

      {!progress && !error && (
        <p className="py-10 text-center text-xl font-semibold text-slate-600">
          Loading your stars…
        </p>
      )}
    </main>
  );
}
