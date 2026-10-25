"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCachedIdentity } from "@/lib/offline/cache";
import {
  offlineSessionFromIdentity,
  resolveAndStoreSession,
  storeSession,
  type StudentSession,
} from "@/lib/session/student-session";
import AvatarPhoto from "./components/avatar-photo";
import MorphButton from "./components/morph-button";
import { USMBrand, USMFooter } from "./components/usm-brand";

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
    resolveAndStoreSession()
      .then(async (outcome) => {
        if (cancelled) return;
        if (outcome.status === "ok") {
          setSession(outcome.session);
          setPhase("ready");
        } else if (outcome.status === "unbound") {
          setPhase("unbound");
        } else if (outcome.session) {
          setSession(outcome.session);
          setPhase("ready");
        } else {
          // Cold start offline (T7.1): sessionStorage is empty, so fall back
          // to the last identity cached in IndexedDB.
          const identity = await getCachedIdentity();
          if (cancelled) return;
          if (identity) {
            const offlineSession = offlineSessionFromIdentity(identity);
            storeSession(offlineSession);
            setSession(offlineSession);
            setPhase("ready");
          } else {
            setPhase("offline");
          }
        }
      })
      .catch(() => {
        if (!cancelled) setPhase("offline");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="bp-sky-page relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 pb-24 pt-10">
      {/* Quiet, non-interactive ambience. Hidden from assistive tech. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="bp-float absolute left-[8%] top-[12%] h-24 w-24 rounded-[2rem] bg-white/50 blur-sm" />
        <span className="bp-float-slow absolute right-[10%] top-[18%] h-16 w-16 rounded-full bg-amber-200/60" />
        <span className="bp-float absolute bottom-[14%] left-[16%] h-12 w-12 rotate-12 rounded-2xl bg-emerald-200/60" />
        <span className="bp-float-slow absolute bottom-[20%] right-[14%] h-20 w-20 rounded-[2rem] bg-sky-200/50" />
      </div>

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center gap-7">
        <USMBrand className="bp-rise" />

        {phase === "loading" && (
          <div className="flex flex-col items-center gap-4 py-16">
            <span className="bp-float text-6xl" aria-hidden>
              🌈
            </span>
            <p className="text-xl font-extrabold text-slate-700">BrightPath…</p>
          </div>
        )}

        {phase === "ready" && session && (
          <>
            <h1 className="bp-rise text-center text-2xl font-extrabold tracking-tight text-slate-800 sm:text-3xl">
              Hello! Who is learning today?
            </h1>

            {session.offline && (
              <p className="bp-banner flex items-center gap-2 rounded-full bg-amber-100 px-5 py-2 text-base font-bold text-amber-800">
                <span aria-hidden>📴</span>
                Offline — your saved activities are ready
              </p>
            )}

            <div className="bp-card bp-rise w-full p-6 sm:p-8">
              <div className="flex justify-center">
                <MorphButton
                  variant="sun"
                  size="lg"
                  fullWidth
                  onClick={() => router.push("/home")}
                  ariaLabel={`Log in as ${session.student.displayName}`}
                  className="!min-h-28 !px-6"
                >
                  <AvatarPhoto
                    avatar={session.student.avatar}
                    photoUrl={session.student.photoUrl}
                    photoClassName="h-24 w-24 rounded-full object-cover ring-4 ring-white"
                    emojiClassName="text-5xl sm:text-6xl"
                  />
                  <span className="truncate text-3xl font-extrabold text-slate-900">
                    {session.student.displayName}
                  </span>
                  <span className="ml-1 rounded-full bg-white/70 px-3 py-1 text-sm font-extrabold text-slate-700">
                    Start
                  </span>
                </MorphButton>
              </div>
              <p className="mt-4 text-center text-base font-semibold text-slate-500">
                Tap your picture to start learning
              </p>
            </div>

            <USMFooter />
          </>
        )}

        {phase === "unbound" && (
          <div className="bp-card bp-rise flex w-full flex-col items-center gap-5 p-8 text-center">
            <span className="text-6xl" aria-hidden>
              📱
            </span>
            <h1 className="text-2xl font-extrabold text-slate-800">This tablet is new</h1>
            <p className="max-w-md text-lg font-medium text-slate-600">
              Ask your teacher to help you set it up for learning.
            </p>
            <MorphButton variant="primary" onClick={() => router.push("/bind")}>
              Set up this device
            </MorphButton>
            <USMFooter />
          </div>
        )}

        {phase === "offline" && (
          <div className="bp-card bp-rise flex w-full flex-col items-center gap-5 p-8 text-center">
            <span className="text-6xl" aria-hidden>
              📡
            </span>
            <h1 className="text-2xl font-extrabold text-slate-800">The school is not answering</h1>
            <p className="max-w-md text-lg font-medium text-slate-600">
              Check the internet, then try again.
            </p>
            <MorphButton variant="primary" onClick={() => router.refresh()}>
              Try again
            </MorphButton>
            <USMFooter />
          </div>
        )}
      </div>

      {/* Adult gate: small, always the only other entry (PRD F2). */}
      <button
        type="button"
        onClick={() => router.push("/teacher/login")}
        aria-label="Teacher entrance"
        className="absolute bottom-5 right-5 z-10 flex min-h-16 min-w-16 flex-col items-center justify-center rounded-full bg-white/80 px-3 text-2xl shadow-md shadow-sky-900/10 backdrop-blur transition hover:bg-white active:scale-95"
      >
        <span aria-hidden>👩‍🏫</span>
        <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
          Teacher
        </span>
      </button>
    </main>
  );
}
