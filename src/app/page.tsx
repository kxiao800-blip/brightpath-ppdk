"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { avatarEmoji } from "@/lib/avatar";
import { resolveAndStoreSession, type StudentSession } from "@/lib/session/student-session";

/**
 * Login page = app root (PRD F2: the ONLY daily entry). Every app start
 * lands here. Two entries exist, nothing else:
 *  - the student's avatar as a big one-tap button (>=64px touch target)
 *  - a small teacher icon (adult gate -> password required)
 * No path skips this page into /home (see /home guard).
 */
export default function LoginPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<"loading" | "ready" | "unbound" | "offline">("loading");
  const [session, setSession] = useState<StudentSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    resolveAndStoreSession().then((outcome) => {
      if (cancelled) return;
      if (outcome.status === "ok") {
        setSession(outcome.session);
        setPhase("ready");
      } else if (outcome.status === "unbound") {
        setPhase("unbound");
      } else {
        if (outcome.session) {
          setSession(outcome.session);
          setPhase("ready");
        } else {
          setPhase("offline");
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sky-100 p-8">
      {phase === "loading" && (
        <div className="flex flex-col items-center gap-4">
          <span className="text-6xl" aria-hidden>
            🌈
          </span>
          <p className="text-xl font-semibold text-slate-700">BrightPath…</p>
        </div>
      )}

      {phase === "ready" && session && (
        <div className="flex flex-col items-center gap-10">
          <h1 className="text-2xl font-bold text-slate-800">Hello! Who is learning today?</h1>
          <button
            type="button"
            onClick={() => router.push("/home")}
            aria-label={`Log in as ${session.student.displayName}`}
            className="flex min-h-40 min-w-40 flex-col items-center justify-center gap-3 rounded-3xl bg-white px-10 py-8 text-7xl shadow-lg shadow-sky-900/10 transition active:scale-95"
          >
            <span aria-hidden>{avatarEmoji(session.student.avatar)}</span>
            <span className="text-3xl font-bold text-slate-800">
              {session.student.displayName}
            </span>
          </button>
        </div>
      )}

      {phase === "unbound" && (
        <div className="flex flex-col items-center gap-6 text-center">
          <span className="text-6xl" aria-hidden>
            📱
          </span>
          <h1 className="text-2xl font-bold text-slate-800">This device is not set up yet</h1>
          <p className="max-w-md text-slate-600">
            Ask your teacher to help you set up this tablet for learning.
          </p>
          <button
            type="button"
            onClick={() => router.push("/bind")}
            className="min-h-24 rounded-2xl bg-sky-600 px-10 text-2xl font-bold text-white shadow-lg transition active:scale-95"
          >
            Set up this device
          </button>
        </div>
      )}

      {phase === "offline" && (
        <div className="flex flex-col items-center gap-6 text-center">
          <span className="text-6xl" aria-hidden>
            📡
          </span>
          <h1 className="text-2xl font-bold text-slate-800">Can&apos;t reach the school server</h1>
          <p className="max-w-md text-slate-600">
            Please check the internet connection, then try again.
          </p>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="min-h-16 rounded-2xl bg-sky-600 px-8 text-xl font-bold text-white shadow transition active:scale-95"
          >
            Try again
          </button>
        </div>
      )}

      {/* Adult gate: small, always the only other entry (PRD F2). */}
      <button
        type="button"
        onClick={() => router.push("/teacher/login")}
        aria-label="Teacher entrance"
        className="absolute bottom-6 right-6 flex min-h-16 min-w-16 items-center justify-center rounded-full bg-white/80 text-2xl shadow"
      >
        <span aria-hidden>👩‍🏫</span>
      </button>
    </main>
  );
}
