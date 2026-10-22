"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { avatarEmoji } from "@/lib/avatar";
import { getStoredSession, type StudentSession } from "@/lib/session/student-session";

/**
 * Student home (F3 placeholder until M5). Client-side guard: no path may
 * show this page without a stored student session — otherwise bounce back
 * to the login page (PRD F2: no skip-the-login-page route).
 */
export default function HomePage() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = getStoredSession();
    if (!stored) {
      router.replace("/");
      return;
    }
    setSession(stored);
    setReady(true);
  }, [router]);

  if (!ready || !session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-sky-100">
        <p className="text-xl font-semibold text-slate-700">Loading…</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-10 bg-sky-100 p-8">
      <div className="flex items-center gap-4 rounded-3xl bg-white px-8 py-4 shadow">
        <span className="text-6xl" aria-hidden>
          {avatarEmoji(session.student.avatar)}
        </span>
        <span className="text-3xl font-bold text-slate-800">
          Hi, {session.student.displayName}!
        </span>
      </div>

      {/* F3 cards — the stars card is completed in M5. */}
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
          disabled
          className="flex min-h-36 min-w-56 flex-col items-center justify-center gap-3 rounded-3xl bg-white text-6xl opacity-60 shadow"
        >
          <span aria-hidden>⭐</span>
          <span className="text-xl font-bold text-slate-700">My stars</span>
          <span className="text-xs text-slate-500">(coming in M5)</span>
        </button>
      </div>
      {/* Student UI has no logout/unbind entry (PRD F1). */}
    </main>
  );
}
