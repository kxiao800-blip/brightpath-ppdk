"use client";

import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { useStudentProgress } from "../use-student-progress";
import ActivityPicture from "../../components/activity-picture";
import { areaOf } from "../../components/category";
import { Icon, Star, StarRow } from "../../components/icons";
import LibraryBackdrop from "../../components/library-backdrop";
import MorphButton from "../../components/morph-button";
import StudentHeader, { OfflineNotice, PageLoading } from "../../components/student-header";

/**
 * My progress (T5.4, PRD F6): a star total and one badge per content pack.
 * Deliberately shows no percentages or scores — badges and stars only.
 */
export default function ProgressPage() {
  const router = useRouter();
  const { session, progress, error, offlineUsed } = useStudentProgress();

  if (!session) return <PageLoading />;

  // Badges already won come first, so the page opens with something to enjoy.
  const items = progress
    ? [...progress.items].sort((a, b) => Number(b.completed) - Number(a.completed))
    : [];

  return (
    <main className="bp-page bp-library px-4 py-6 sm:px-8">
      <LibraryBackdrop />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <StudentHeader
          title="My stars"
          avatar={session.student.avatar}
          photoUrl={session.student.photoUrl}
        />

        {offlineUsed && <OfflineNotice>No internet. Your stars are safe on this tablet.</OfflineNotice>}

        {error && (
          <div role="alert" className="bp-card flex flex-col items-center gap-5 p-10 text-center">
            <Icon name="cloudAlert" className="h-20 w-20 text-lake" />
            <p className="text-2xl font-semibold">We can’t reach the school yet.</p>
            <MorphButton onClick={() => window.location.reload()}>Try again</MorphButton>
          </div>
        )}

        {!progress && !error && (
          <p role="status" className="py-16 text-center text-2xl font-semibold text-soft">
            Finding your stars…
          </p>
        )}

        {progress && (
          <section
            className="bp-rise bp-stars flex items-center justify-center gap-4 rounded-[2rem] p-5 sm:p-7"
            role="img"
            aria-label={`${progress.totalStars} stars collected`}
          >
            <Star className="bp-pop h-20 w-20 sm:h-24 sm:w-24" />
            <span className="text-7xl font-bold tabular-nums sm:text-8xl">
              {progress.totalStars}
            </span>
          </section>
        )}

        {progress && items.length === 0 && (
          <p className="bp-card p-12 text-center text-2xl font-semibold">
            Your badges will grow here.
          </p>
        )}

        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" aria-label="Badges">
          {items.map((item, index) => (
            <button
              key={item.assignmentId}
              type="button"
              onClick={() => router.push(`/home/activities/${item.assignmentId}`)}
              aria-label={
                item.completed
                  ? `${item.titleEn}: ${item.bestStars} of 3 stars. Play again`
                  : `${item.titleEn}: not finished yet. Play`
              }
              style={{ "--i": Math.min(index, 8) } as CSSProperties}
              className="bp-card bp-press bp-tile flex min-h-52 flex-col items-center gap-3 p-3 sm:p-5 text-center"
            >
              <span
                className={`relative rounded-full border-[6px] ${
                  item.completed ? "border-sun" : "border-dashed border-line"
                }`}
              >
                <ActivityPicture
                  src={item.coverImageUrl}
                  engineType={item.engineType}
                  area={areaOf(item)}
                  className={`h-24 w-24 !rounded-full ${item.completed ? "" : "opacity-80"}`}
                />
              </span>
              <span className="flex flex-1 items-center text-lg font-semibold leading-snug">
                {item.titleEn}
              </span>
              <StarRow count={item.bestStars} />
            </button>
          ))}
        </section>
      </div>
    </main>
  );
}
