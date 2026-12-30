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
import { Icon, PlayIcon, type IconName } from "./components/icons";
import MorphButton from "./components/morph-button";
import Scenery, { StoryStar } from "./components/scenery";
import { USMBrand } from "./components/usm-brand";

/**
 * Login page = app root (PRD F2: the ONLY daily entry). Every app start
 * lands here. Two entries exist, nothing else:
 *  - the student's own picture as one big button
 *  - a small teacher entrance (adult gate -> password required)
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
    <main className="bp-page relative flex flex-col overflow-hidden px-5 py-6 sm:px-8">
      <Scenery />

      <header className="relative flex items-center justify-between gap-3 sm:px-4">
        <USMBrand />
        <button
          type="button"
          onClick={() => router.push("/teacher/login")}
          aria-label="Teacher entrance"
          className="bp-glass flex min-h-14 items-center gap-2 rounded-full px-4 text-base font-semibold text-lake-deep sm:px-6"
        >
          <Icon name="teacher" className="h-7 w-7" />
          Teacher
        </button>
      </header>

      <div className="bp-entry relative flex flex-1 flex-col items-center justify-center gap-6 text-center">
        {phase === "loading" && (
          <p role="status" className="text-2xl font-semibold text-soft">
            Getting ready…
          </p>
        )}

        {phase === "ready" && session && (
          <>
            <h1 className="bp-rise max-w-full break-words text-4xl font-bold tracking-tight sm:text-5xl">
              Hello, {session.student.displayName}!
            </h1>
            <button
              type="button"
              onClick={() => router.push("/home")}
              aria-hidden
              tabIndex={-1}
              className="bp-pop bp-breathe flex h-56 w-56 items-center justify-center rounded-full border-8 border-white bg-lake-wash text-[7.5rem] leading-none sm:h-64 sm:w-64"
            >
              <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
                <AvatarPhoto avatar={session.student.avatar} photoUrl={session.student.photoUrl} />
              </span>
            </button>
            <MorphButton
              variant="sun"
              onClick={() => router.push("/home")}
              ariaLabel={`Log in as ${session.student.displayName}`}
              className="min-h-20 px-14 text-2xl"
            >
              <PlayIcon className="h-8 w-8" /> Start
            </MorphButton>
            {session.offline && (
              <p className="flex items-center gap-2 rounded-full bg-white px-5 py-2 text-base font-medium">
                <Icon name="cloudWait" /> No internet. Your activities still work.
              </p>
            )}
          </>
        )}

        {phase === "unbound" && (
          <Message
            icon="tablet"
            title="Welcome to BrightPath!"
            text="Ask your teacher to help set up this tablet."
            action="Set up this tablet"
            onAction={() => router.push("/bind")}
          />
        )}

        {phase === "offline" && (
          <Message
            icon="cloudAlert"
            title="No internet yet"
            text="Check the Wi-Fi, then try again."
            action="Try again"
            onAction={() => window.location.reload()}
          />
        )}
      </div>
    </main>
  );
}

function Message({
  icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: IconName;
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <section className="bp-rise flex w-full flex-col items-center">
      <StoryStar className="bp-welcome-art" />
      <h1 className="bp-welcome-title">{title}</h1>
      <p className="mt-3 max-w-sm text-lg text-soft sm:max-w-xl sm:text-xl">{text}</p>
      <MorphButton className="mt-8 sm:min-h-20 sm:px-10 sm:text-2xl" onClick={onAction}>
        <Icon name={icon} className="h-7 w-7" /> {action}
        <Icon name="next" className="h-6 w-6" />
      </MorphButton>
    </section>
  );
}
