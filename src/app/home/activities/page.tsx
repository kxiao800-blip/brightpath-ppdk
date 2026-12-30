"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { StudentActivitySummary } from "@/engines/content";
import type { LearningCategory } from "@/lib/entities";
import { LEARNING_CATEGORIES } from "@/lib/learning-category";
import { loadListedActivity } from "@/lib/offline/sync";
import { getStoredSession } from "@/lib/session/student-session";
import { useStudentProgress } from "../use-student-progress";
import ActivityPicture from "../../components/activity-picture";
import LibraryBackdrop from "../../components/library-backdrop";
import { areaOf } from "../../components/category";
import { Icon, PlayIcon, StarRow } from "../../components/icons";
import MorphButton from "../../components/morph-button";
import StudentHeader, { OfflineNotice, PageLoading } from "../../components/student-header";

let returnView: { expiresAt: number; left: number; area: LearningCategory } | null = null;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function ActivitiesPage() {
  const router = useRouter();
  const { session, activities, error, offlineUsed } = useStudentProgress();
  const [saved] = useState(() =>
    returnView && returnView.expiresAt === getStoredSession()?.expiresAt ? returnView : null,
  );
  useEffect(() => { returnView = null; }, []);

  if (!session) return <PageLoading />;

  const open = (item: StudentActivitySummary, left: number, area: LearningCategory) => {
    returnView = { expiresAt: session.expiresAt, left, area };
    const token = getStoredSession()?.token;
    if (token) void loadListedActivity(item.assignmentId, token);
    router.push(`/home/activities/${item.assignmentId}`);
  };

  return (
    <main className="bp-page bp-library activity-library">
      <LibraryBackdrop />
      <div className="library-frame">
        <StudentHeader title="My activities" avatar={session.student.avatar} photoUrl={session.student.photoUrl} />
        {offlineUsed && <OfflineNotice>No internet. These are saved on your tablet.</OfflineNotice>}
        {error ? (
          <div role="alert" className="bp-card flex flex-col items-center gap-5 p-8 text-center">
            <Icon name="cloudAlert" className="h-16 w-16 text-lake" />
            <p className="text-xl font-semibold">We can’t reach the school yet.</p>
            <MorphButton onClick={() => window.location.reload()}>Try again</MorphButton>
          </div>
        ) : !activities ? (
          <div role="status" aria-label="Loading activities" className="flex-1 animate-pulse rounded-3xl bg-white/60" />
        ) : activities.length === 0 ? (
          <p className="bp-card p-10 text-center text-xl font-semibold">
            Nothing here yet. Your teacher will add something soon.
          </p>
        ) : (
          <ActivityShelf activities={activities} saved={saved} open={open} />
        )}
      </div>
    </main>
  );
}

function ActivityShelf({ activities, saved, open }: {
  activities: StudentActivitySummary[];
  saved: typeof returnView;
  open: (item: StudentActivitySummary, left: number, area: LearningCategory) => void;
}) {
  const router = useRouter();
  const track = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const groups = useMemo(() =>
    (Object.keys(LEARNING_CATEGORIES) as LearningCategory[])
      .map((area) => ({ area, items: activities.filter((item) => areaOf(item) === area) }))
      .filter((group) => group.items.length), [activities]);
  const [selected, setSelected] = useState(saved?.area ?? groups[0].area);
  const tabIndex = Math.max(0, groups.findIndex((group) => group.area === selected));
  const active = groups[tabIndex].area;
  const destination = useRef<number | null>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const el = track.current!;
    if (saved) el.scrollLeft = saved.left;

    // Let the swipe finish before aligning a boundary. A wide section can scroll freely.
    let timer: number;
    function settle() {
      if (drag.current || !el.clientWidth) return;
      const center = el.scrollLeft + el.clientWidth / 2;
      const sections = Array.from(el.children) as HTMLElement[];
      const section = sections.find((item) => item.offsetLeft + item.offsetWidth >= center)
        ?? sections[sections.length - 1];
      const start = section.offsetLeft;
      const end = start + section.offsetWidth - el.clientWidth;
      const left = Math.max(start, Math.min(end, el.scrollLeft));
      if (Math.abs(el.scrollLeft - left) > 1) {
        el.scrollTo({ left, behavior: reduced() ? "instant" : "smooth" });
      }
    }
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 140);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    el.addEventListener("scroll", schedule);
    el.addEventListener("pointerup", schedule);
    el.addEventListener("pointercancel", schedule);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      el.removeEventListener("scroll", schedule);
      el.removeEventListener("pointerup", schedule);
      el.removeEventListener("pointercancel", schedule);
    };
  }, [saved]);

  useLayoutEffect(() => {
    const bar = tabs.current!;
    const tab = bar.querySelectorAll("button")[tabIndex];
    bar.scrollTo({ left: tab.offsetLeft + (tab.offsetWidth - bar.clientWidth) / 2,
      behavior: reduced() || bar.dataset.ready !== "yes" ? "instant" : "smooth" });
    bar.dataset.ready = "yes";
  }, [tabIndex]);

  function go(index: number) {
    const el = track.current!;
    const section = el.children[index] as HTMLElement;
    const left = Math.min(section.offsetLeft, el.scrollWidth - el.clientWidth);
    destination.current = Math.abs(el.scrollLeft - left) < 1 ? null : left;
    setSelected(groups[index].area);
    el.scrollTo({ left, behavior: reduced() ? "instant" : "smooth" });
  }

  function followScroll() {
    const el = track.current!;
    if (destination.current !== null) {
      if (Math.abs(el.scrollLeft - destination.current) < 1) destination.current = null;
      return;
    }
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    const marker = el.scrollLeft + el.clientWidth / 2;
    let index = 0;
    if (el.scrollLeft > 1) {
      while (index + 1 < groups.length &&
        (end || (el.children[index + 1] as HTMLElement).offsetLeft <= marker)) index++;
    }
    setSelected(groups[index].area);
  }

  useEffect(() => {
    const el = track.current!;
    function wheel(event: WheelEvent) {
      destination.current = null;
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      if (el.scrollWidth <= el.clientWidth) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientWidth : 1;
      const delta = event.deltaY * unit;
      // A single mouse-wheel notch must also be able to cross a section boundary.
      for (const section of Array.from(el.children) as HTMLElement[]) {
        const start = section.offsetLeft;
        const end = start + section.offsetWidth - el.clientWidth;
        const edge = delta > 0 ? end : start;
        if (Math.abs(el.scrollLeft - edge) <= 1 && Math.abs(delta) >= 40) {
          const sibling = delta > 0 ? section.nextElementSibling : section.previousElementSibling;
          if (sibling instanceof HTMLElement) {
            const left = sibling.offsetLeft + (delta > 0 ? 0 : sibling.offsetWidth - el.clientWidth);
            el.scrollTo({ left, behavior: reduced() ? "instant" : "smooth" });
            return;
          }
        }
      }
      el.scrollLeft += delta;
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  return (
    <>
      <div ref={track} className="activity-track" aria-label="Activities" role="region"
        onScroll={followScroll}
        onDragStart={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          destination.current = null;
          if (event.pointerType === "mouse" && event.button === 0) {
            drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
          }
        }}
        onPointerMove={(event) => {
          if (!drag.current || !(event.buttons & 1)) return;
          const delta = drag.current.x - event.clientX;
          if (Math.abs(delta) < 5) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.scrollLeft = drag.current.left + delta;
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            destination.current = null;
            event.currentTarget.scrollBy({ left: event.currentTarget.clientWidth * (event.key === "ArrowRight" ? .65 : -.65),
              behavior: reduced() ? "instant" : "smooth" });
          }
        }}>
        {groups.map(({ area, items }) => (
          <section key={area} aria-label={LEARNING_CATEGORIES[area].label} className="activity-sheet">
            {items.map((item) => (
              <button key={item.assignmentId} type="button" className="bp-card bp-press activity-tile"
                onPointerEnter={() => router.prefetch(`/home/activities/${item.assignmentId}`)}
                onFocus={() => router.prefetch(`/home/activities/${item.assignmentId}`)}
                onClick={() => open(item, track.current!.scrollLeft, active)}
                aria-label={`Play ${item.titleEn}. ${item.bestStars} of 3 stars`}>
                <ActivityPicture src={item.coverImageUrl} engineType={item.engineType}
                  area={area} className="h-full w-full min-h-0 !rounded-2xl" />
                <span className="activity-title">{item.titleEn}</span>
                <span className="flex w-full items-center justify-between">
                  <StarRow count={item.bestStars} className="h-6 w-6" />
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-lake text-white">
                    <PlayIcon className="h-5 w-5" />
                  </span>
                </span>
              </button>
            ))}
          </section>
        ))}
      </div>
      <div ref={tabs} role="group" aria-label="Learning area" className="area-tabs">
        <div className="area-rail" style={{ "--areas": groups.length, "--active": tabIndex } as CSSProperties}>
          {groups.map(({ area }, index) => (
            <button key={area} type="button" aria-pressed={area === active}
              onClick={() => go(index)}>
              <Icon name={area} className="h-5 w-5" />
              {LEARNING_CATEGORIES[area].label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
