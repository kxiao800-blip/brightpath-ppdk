"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { StudentActivitySummary } from "@/engines/content";
import type { LearningCategory } from "@/lib/entities";
import { LEARNING_CATEGORIES } from "@/lib/learning-category";
import { getCachedActivities } from "@/lib/offline/cache";
import { localBestIncludingPending } from "@/lib/offline/queue";
import { loadListedActivity, prefetchActivitiesForOffline, previousActivityList } from "@/lib/offline/sync";
import {
  clearStoredSession,
  getStoredSession,
  studentFetch,
  type StudentSession,
} from "@/lib/session/student-session";
import ActivityPicture from "../../components/activity-picture";
import { areaOf, CATEGORY_STYLE } from "../../components/category";
import { Icon, PlayIcon, StarRow } from "../../components/icons";
import MorphButton from "../../components/morph-button";
import StudentHeader, { OfflineNotice, PageLoading } from "../../components/student-header";

/** Stars on this tablet count even before they reach the school server. */
async function withLocalStars(list: StudentActivitySummary[]): Promise<StudentActivitySummary[]> {
  const bests = await localBestIncludingPending();
  return list.map((item) => ({
    ...item,
    bestStars: Math.max(item.bestStars, bests[item.assignmentId] ?? 0),
  }));
}

/**
 * My activities (T4.3 queue, F3 card list). One suggested activity on top, so
 * a child never has to choose from a wall of cards; everything else follows,
 * filterable by learning area. Each card is a single big button.
 */
export default function ActivitiesPage() {
  const router = useRouter();
  const [session, setSession] = useState<StudentSession | null>(null);
  const [activities, setActivities] = useState<StudentActivitySummary[] | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<LearningCategory | null>(null);
  const [offlineUsed, setOfflineUsed] = useState(false);

  useEffect(() => {
    const stored = getStoredSession();
    if (!stored) {
      router.replace("/");
      return;
    }
    setSession(stored);

    let cancelled = false;
    const previous = stored.token && previousActivityList(stored.token);
    if (previous) {
      setActivities(previous);
      void withLocalStars(previous).then((shown) => {
        if (!cancelled) setActivities((current) => current === previous ? shown : current);
      }).catch(() => undefined);
    }
    void (async () => {
      if (stored.token) {
        try {
          const res = await studentFetch("/api/student/activities");
          if (cancelled) return;
          if (res.status === 401 || res.status === 403) {
            clearStoredSession();
            router.replace("/");
            return;
          }
          if (res.ok) {
            const data = (await res.json()) as StudentActivitySummary[];
            const shown = await withLocalStars(data);
            if (cancelled) return;
            setActivities(shown);
            // Download content + pictures so the next start works offline (T7.5).
            const token = getStoredSession()?.token;
            if (token) void prefetchActivitiesForOffline(data, token).catch(() => undefined);
            return;
          }
        } catch {
          // Offline: use the saved copy below.
        }
      }

      const cached = await withLocalStars(previous || await getCachedActivities());
      if (cancelled) return;
      if (cached.length > 0) {
        setActivities(cached);
        setOfflineUsed(true);
      } else {
        setError(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // Something new first, otherwise the one with the most stars still to win.
  const areas = (Object.keys(LEARNING_CATEGORIES) as LearningCategory[]).filter((area) =>
    activities?.some((item) => areaOf(item) === area),
  );
  const items = (activities ?? []).filter((item) => !selected || areaOf(item) === selected);
  const next = items.length
    ? items.reduce((best, item) => (item.bestStars < best.bestStars ? item : best))
    : null;
  const remaining = items.filter((item) => item !== next);
  useEffect(() => {
    if (next) router.prefetch(`/home/activities/${next.assignmentId}`);
  }, [next, router]);

  if (!session) return <PageLoading />;

  const open = (item: StudentActivitySummary) => {
    const token = getStoredSession()?.token;
    if (token) void loadListedActivity(item.assignmentId, token);
    router.push(`/home/activities/${item.assignmentId}`);
  };

  return (
    <main className="bp-page bp-library px-4 py-5 sm:px-8 sm:py-7">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <StudentHeader
          title="My activities"
          avatar={session.student.avatar}
          photoUrl={session.student.photoUrl}
        />

        {offlineUsed && <OfflineNotice>No internet. These are saved on your tablet.</OfflineNotice>}

        {error && (
          <div role="alert" className="bp-card flex flex-col items-center gap-5 p-10 text-center">
            <Icon name="cloudAlert" className="h-20 w-20 text-lake" />
            <p className="text-2xl font-semibold">We can’t reach the school yet.</p>
            <MorphButton onClick={() => window.location.reload()}>Try again</MorphButton>
          </div>
        )}

        {activities === null && !error && (
          <div role="status" aria-label="Loading activities" className="flex flex-col gap-8">
            <div className="h-56 animate-pulse rounded-[2rem] bg-white" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {[0, 1, 2, 3].map((key) => (
                <div key={key} className="h-52 animate-pulse rounded-[2rem] bg-white" />
              ))}
            </div>
          </div>
        )}

        {activities?.length === 0 && (
          <p className="bp-card p-12 text-center text-2xl font-semibold">
            Nothing here yet. Your teacher will add something soon.
          </p>
        )}

        {areas.length > 1 && (
          <div role="group" aria-label="Learning area" className="bp-filters flex flex-wrap gap-2">
            {[null, ...areas].map((area) => (
              <button
                key={area ?? "all"}
                type="button"
                aria-pressed={selected === area}
                onClick={() => setSelected(area)}
                className="flex min-h-16 flex-auto items-center justify-center gap-2 rounded-2xl bg-white px-3 font-semibold"
              >
                <Icon
                  name={area ?? "overview"}
                  className={`h-6 w-6 shrink-0 ${area ? CATEGORY_STYLE[area].text : "text-lake"}`}
                />
                {area ? LEARNING_CATEGORIES[area].label : "All"}
              </button>
            ))}
          </div>
        )}

        {next && (
          <section
            key={next.assignmentId}
            aria-label="Next activity"
            className="bp-card bp-rise bp-feature flex items-center gap-5 p-5 sm:gap-7 sm:p-7"
          >
            <ActivityPicture
              src={next.coverImageUrl}
              engineType={next.engineType}
              area={areaOf(next)}
              className="h-24 w-24 sm:h-36 sm:w-36"
            />
            <div className="grid min-w-0 flex-1 items-center gap-2 sm:grid-cols-[1fr_auto] sm:gap-x-6">
              <h2 className="break-words text-2xl font-bold tracking-tight sm:self-end sm:text-4xl">{next.titleEn}</h2>
              <span className="sm:col-start-1 sm:self-start"><StarRow count={next.bestStars} className="h-8 w-8" /></span>
              <span className="justify-self-start rounded-full sm:col-start-2 sm:row-span-2 sm:row-start-1">
                <MorphButton
                  variant="sun"
                  onClick={() => open(next)}
                  ariaLabel={`Play ${next.titleEn}`}
                  className="min-h-16 px-6 sm:px-12"
                >
                  <PlayIcon className="h-7 w-7" /> Play
                </MorphButton>
              </span>
            </div>
          </section>
        )}

        {remaining.length > 0 && (
          <section aria-label="More activities" className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 sm:gap-5">
            {remaining.map((item, index) => (
              <button
                key={item.assignmentId}
                type="button"
                onPointerEnter={() => router.prefetch(`/home/activities/${item.assignmentId}`)}
                onFocus={() => router.prefetch(`/home/activities/${item.assignmentId}`)}
                onClick={() => open(item)}
                aria-label={`Play ${item.titleEn}. ${item.bestStars} of 3 stars`}
                style={{ "--i": index } as CSSProperties}
                className="bp-card bp-press bp-tile flex min-h-48 flex-col items-center gap-3 p-3 sm:p-4 text-center"
              >
                <ActivityPicture
                  src={item.coverImageUrl}
                  engineType={item.engineType}
                  area={areaOf(item)}
                  className="h-24 w-full sm:h-28"
                />
                <span className="flex flex-1 items-center text-lg font-semibold leading-snug">
                  {item.titleEn}
                </span>
                <StarRow count={item.bestStars} />
              </button>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
