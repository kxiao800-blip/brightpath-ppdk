"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { avatarEmoji } from "@/lib/avatar";
import {
  clearStoredSession,
  getStoredSession,
  type StudentSession,
} from "@/lib/session/student-session";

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

  useEffect(() => {
    const stored = getStoredSession();
    if (!stored) {
      router.replace("/");
      return;
    }
    setSession(stored);
    setReady(true);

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
        if (!res.ok) return;
        const data = (await res.json()) as { totalStars: number };
        if (!cancelled) setTotalStars(data.totalStars);
      })
      .catch(() => {
        // Offline is handled by the offline milestone; keep the page usable.
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!ready || !session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-sky-100">
        <p className="text-xl font-semibold text-slate-700">Loading…</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-10 bg-gradient-to-b from-sky-100 via-white to-violet-100 p-8">
      <div className="flex items-center gap-4 rounded-3xl bg-white px-8 py-4 shadow">
        <span className="text-6xl" aria-hidden>
          {avatarEmoji(session.student.avatar)}
        </span>
        <span className="text-3xl font-bold text-slate-800">
          Hi, {session.student.displayName}!
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <button
          type="button"
          onClick={() => router.push("/home/activities")}
          aria-label="Open my activities"
          className="flex min-h-36 min-w-56 flex-col items-center justify-center gap-3 rounded-3xl bg-white text-6xl shadow-lg shadow-sky-900/10 transition active:scale-95"
        >
          <span aria-hidden>🎮</span>
          <span className="text-xl font-bold text-slate-700">My activities</span>
        </button>
        <button
          type="button"
          onClick={() => router.push("/home/progress")}
          aria-label="Open my stars"
          className="flex min-h-36 min-w-56 flex-col items-center justify-center gap-3 rounded-3xl bg-white text-6xl shadow-lg shadow-sky-900/10 transition active:scale-95"
        >
          <span aria-hidden>⭐</span>
          <span className="text-xl font-bold text-slate-700">My stars</span>
          <span
            aria-label={totalStars === null ? "Star count loading" : `${totalStars} stars`}
            className="flex items-center gap-1 rounded-full bg-amber-100 px-4 py-1 text-lg font-extrabold text-amber-700"
          >
            <span aria-hidden>⭐</span>
            {totalStars === null ? "—" : totalStars}
          </span>
        </button>
      </div>
      {/* Student UI has no logout/unbind entry (PRD F1). */}
    </main>
  );
}
