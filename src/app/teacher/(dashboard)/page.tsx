"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/app/components/icons";
import { StoryStar } from "@/app/components/scenery";
import StaffLoading from "@/app/components/staff-loading";
import { clearStaffSession, getStaffSession, type StaffSession } from "@/lib/staff-session";

/**
 * Dashboard home (T2.1): the four things a teacher comes here to do, in the
 * order they usually happen, each with its live numbers.
 */

interface Overview {
  classes: number;
  students: number;
  activities: number;
  assignments: number;
  results: number;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

const STEPS: Array<{
  href: string;
  icon: IconName;
  title: string;
  detail: string;
  numbers: (overview: Overview) => string;
}> = [
  {
    href: "/teacher/classes",
    icon: "people",
    title: "Classes and children",
    detail: "Class codes, child profiles and tablets",
    numbers: (o) =>
      `${plural(o.classes, "class", "classes")}, ${plural(o.students, "child", "children")}`,
  },
  {
    href: "/teacher/content",
    icon: "content",
    title: "Activity content",
    detail: "Use a ready-made pack or write your own questions",
    numbers: (o) => plural(o.activities, "activity", "activities"),
  },
  {
    href: "/teacher/assignments",
    icon: "assign",
    title: "Assign activities",
    detail: "Choose what each child sees next",
    numbers: (o) => `${o.assignments} assigned`,
  },
  {
    href: "/teacher/reports",
    icon: "report",
    title: "Class report",
    detail: "See who is doing well and who needs help",
    numbers: (o) => plural(o.results, "finished run", "finished runs"),
  },
];

export default function TeacherDashboardPage() {
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      window.location.replace("/teacher/login");
      return;
    }
    setStaff(session);

    void (async () => {
      try {
        const res = await fetch("/api/teacher/overview", {
          headers: { authorization: `Bearer ${session.token}` },
        });
        if (res.status === 401 || res.status === 403) {
          clearStaffSession();
          window.location.replace("/teacher/login");
          return;
        }
        if (res.ok) setOverview((await res.json()) as Overview);
        else setFailed(true);
      } catch {
        setFailed(true);
      }
    })();
  }, []);

  if (!staff) return <StaffLoading />;

  return (
    <section className="flex flex-col gap-7">
      <header className="bp-staff-welcome flex items-center justify-between gap-4 rounded-3xl px-6 py-5 sm:px-9">
        <h1 className="min-w-0 break-words text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Welcome, {staff.user.name}
        </h1>
        <StoryStar className="w-24 shrink-0 sm:w-40" />
      </header>

      {failed && (
        <p role="alert" className="bp-note bp-note-error">
          The numbers could not be loaded. Check the internet connection.
        </p>
      )}

      <ul className="bp-overview bp-panel overflow-hidden">
        {STEPS.map((step) => (
          <li key={step.href} className="border-b border-line last:border-b-0">
            <Link
              href={step.href}
              className="group grid min-h-28 grid-cols-[auto_1fr_auto] items-center gap-x-5 px-5 py-5 transition-colors hover:bg-mist"
            >
              <span className="bp-step-icon flex h-15 w-15 items-center justify-center rounded-full bg-lake-wash text-lake">
                <Icon name={step.icon} className="h-7 w-7" />
              </span>
              <span className="grid min-w-0 gap-x-6 gap-y-1 sm:grid-cols-[1fr_auto] sm:items-center">
                <span>
                  <span className="block text-xl font-semibold">{step.title}</span>
                  <span className="mt-0.5 block text-soft">{step.detail}</span>
                </span>
                <span className="min-h-6 font-semibold text-lake tabular-nums">
                  {overview ? step.numbers(overview) : ""}
                </span>
              </span>
              <Icon name="next" className="h-6 w-6 text-lake" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
