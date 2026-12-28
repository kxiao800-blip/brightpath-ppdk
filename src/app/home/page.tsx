"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStudentProgress } from "./use-student-progress";
import AvatarPhoto from "../components/avatar-photo";
import { Icon, PlayIcon, Star } from "../components/icons";
import LeaveTablet from "../components/leave-tablet";
import { USMBrand } from "../components/usm-brand";
import Scenery from "../components/scenery";
import { PageLoading } from "../components/student-header";
import SyncStatus from "../components/sync-status";

/**
 * Student home (F3, T5.1): exactly two picture-first choices. Playing is the
 * bigger one and carries the guiding ring. The star count comes from the
 * server and is the number the teacher sees too (PRD §9.1).
 */
export default function HomePage() {
  const router = useRouter();
  const { session, progress } = useStudentProgress();
  const totalStars = progress?.totalStars ?? null;
  useEffect(() => {
    router.prefetch("/home/activities");
    router.prefetch("/home/progress");
  }, [router]);

  if (!session) return <PageLoading />;

  const { displayName, avatar, photoUrl } = session.student;

  return (
    <main className="bp-page relative flex flex-col overflow-hidden px-5 py-6 sm:px-8">
      <Scenery />

      {/* Grown-up controls stay quiet and together in one corner. */}
      <div className="relative flex items-center justify-end gap-2 sm:gap-3">
        <USMBrand className="mr-auto" />
        <SyncStatus />
        <LeaveTablet studentName={displayName} />
      </div>

      <div className="relative mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-7 py-8 sm:pb-[11vh]">
        <div className="bp-rise flex items-center justify-center gap-4">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-sun-wash text-6xl">
            <AvatarPhoto avatar={avatar} photoUrl={photoUrl} />
          </span>
          <h1 className="min-w-0 truncate text-4xl font-bold tracking-tight sm:text-5xl">Hi, {displayName}!</h1>
        </div>

        <div className="bp-home-choices grid gap-5 sm:grid-cols-[3fr_2fr] sm:gap-7">
          <button
            type="button"
            onClick={() => router.push("/home/activities")}
            aria-label="Open my activities"
            className="bp-press bp-play flex min-h-40 sm:min-h-64 flex-col items-center justify-center gap-5 rounded-[2.5rem] bg-lake p-8 text-white [--edge:var(--color-lake-deep)]"
          >
            <span className="flex h-28 w-28 items-center justify-center rounded-full bg-white text-lake">
              <PlayIcon className="h-16 w-16" />
            </span>
            <span className="text-4xl font-bold">Play</span>
          </button>

          <button
            type="button"
            onClick={() => router.push("/home/progress")}
            aria-label={
              totalStars === null ? "Open my stars" : `Open my stars: ${totalStars} stars`
            }
            className="bp-press bp-trophy flex min-h-36 flex-col sm:min-h-64 items-center justify-center gap-4 rounded-[2.5rem] bg-white p-8 [--edge:var(--color-sand)]"
          >
            <Star className="h-20 w-20" />
            <span className="text-5xl font-bold tabular-nums">{totalStars ?? "–"}</span>
            <span className="flex items-center gap-1 text-2xl font-semibold">
              My stars <Icon name="next" className="h-7 w-7" />
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}
