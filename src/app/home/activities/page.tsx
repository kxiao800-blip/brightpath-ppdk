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

// Lock the gesture to the current area and the nearest edge of each neighbour.
function swipeRange(el: HTMLElement) {
  const sections = Array.from(el.children) as HTMLElement[];
  const middle = el.scrollLeft + el.clientWidth / 2;
  let index = 0;
  for (let i = 1; i < sections.length; i++) {
    const previous = sections[i - 1];
    if (middle < (previous.offsetLeft + previous.offsetWidth + sections[i].offsetLeft) / 2) break;
    index = i;
  }
  const section = sections[index];
  const start = section.offsetLeft;
  const end = Math.max(start, start + section.offsetWidth - el.clientWidth);
  const previous = sections[index - 1];
  const min = previous ? previous.offsetLeft + previous.offsetWidth - el.clientWidth : start;
  const max = sections[index + 1]?.offsetLeft ?? end;
  return { index, start, end, min, max, clamp: (x: number) => Math.max(min, Math.min(max, x)) };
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
  const drag = useRef<{
    id: number; x: number; left: number; lastX: number; time: number;
    velocity: number; moved: boolean; range: ReturnType<typeof swipeRange>;
  } | null>(null);

  useLayoutEffect(() => {
    const el = track.current!;
    if (saved) el.scrollLeft = saved.left;

    // Let the swipe finish before aligning a boundary. A wide section can scroll freely.
    let timer: number;
    function settle() {
      if (drag.current || !el.clientWidth) return;
      const { start, end } = swipeRange(el);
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
    setSelected(groups[swipeRange(el).index].area);
  }

  useEffect(() => {
    const el = track.current!;
    let wheelRange: ReturnType<typeof swipeRange> | undefined;
    let lastWheel = 0;
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || el.scrollWidth <= el.clientWidth) return;
      event.preventDefault();
      if (drag.current) return;
      destination.current = null;
      if (!wheelRange || event.timeStamp - lastWheel > 200) wheelRange = swipeRange(el);
      lastWheel = event.timeStamp;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientWidth : 1;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = (horizontal ? event.deltaX : event.deltaY) * unit;
      const { start, end, min, max, clamp } = wheelRange;
      if (!horizontal && Math.abs(delta) >= 40 &&
          (delta > 0 ? el.scrollLeft >= end - 1 : el.scrollLeft <= start + 1)) {
        el.scrollTo({ left: delta > 0 ? max : min, behavior: reduced() ? "instant" : "smooth" });
      } else {
        el.scrollLeft = clamp(el.scrollLeft + delta);
      }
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
          if (!event.isPrimary || event.button !== 0) return;
          const el = event.currentTarget;
          destination.current = null;
          el.scrollTo({ left: el.scrollLeft, behavior: "instant" });
          drag.current = {
            id: event.pointerId, x: event.clientX, left: el.scrollLeft,
            lastX: event.clientX, time: event.timeStamp, velocity: 0, moved: false, range: swipeRange(el),
          };
        }}
        onPointerMove={(event) => {
          const gesture = drag.current;
          if (!gesture || gesture.id !== event.pointerId) return;
          if (event.pointerType === "mouse" && !(event.buttons & 1)) return;
          const el = event.currentTarget;
          const delta = gesture.x - event.clientX;
          if (!gesture.moved) {
            if (Math.abs(delta) < 7) return;
            gesture.moved = true;
            el.setPointerCapture(event.pointerId);
          }
          gesture.velocity = (gesture.lastX - event.clientX) / Math.max(1, event.timeStamp - gesture.time);
          gesture.time = event.timeStamp;
          gesture.lastX = event.clientX;
          el.scrollLeft = gesture.range.clamp(gesture.left + delta);
        }}
        onPointerUp={(event) => {
          const gesture = drag.current;
          if (!gesture || gesture.id !== event.pointerId) return;
          drag.current = null;
          const el = event.currentTarget;
          if (!gesture.moved) return;
          const { start, end, min, max, clamp } = gesture.range;
          const speed = event.pointerType === "touch" && event.timeStamp - gesture.time < 90 ? gesture.velocity : 0;
          const projected = clamp(el.scrollLeft + Math.max(-3, Math.min(3, speed)) * 110);
          const threshold = Math.min(120, el.clientWidth * 0.24);
          const left = projected > end + threshold ? max : projected < start - threshold ? min
            : Math.max(start, Math.min(end, projected));
          el.scrollTo({ left, behavior: reduced() ? "instant" : "smooth" });
        }}
        onPointerCancel={(event) => {
          if (drag.current?.id === event.pointerId) drag.current = null;
        }}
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
