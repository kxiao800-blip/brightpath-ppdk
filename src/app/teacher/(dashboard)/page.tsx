"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";

/**
 * Dashboard home (T2.1): a real snapshot instead of a placeholder, so a
 * teacher opening the dashboard can see the class, children, content and
 * practice totals and jump straight into each module.
 */

interface Overview {
  classes: number;
  students: number;
  activities: number;
  assignments: number;
  results: number;
}

const LINKS = [
  {
    href: "/teacher/classes",
    label: "Classes",
    detail: "Class codes, children and device binding",
    icon: "🏫",
    tint: "from-sky-50 to-sky-100 ring-sky-200",
  },
  {
    href: "/teacher/assignments",
    label: "Assign",
    detail: "Send an activity to one child or a whole class",
    icon: "🎯",
    tint: "from-violet-50 to-violet-100 ring-violet-200",
  },
  {
    href: "/teacher/content",
    label: "Content",
    detail: "Create and edit picture and word packs",
    icon: "🧩",
    tint: "from-emerald-50 to-emerald-100 ring-emerald-200",
  },
  {
    href: "/teacher/reports",
    label: "Reports",
    detail: "Stars, completions and per-activity history",
    icon: "📊",
    tint: "from-amber-50 to-amber-100 ring-amber-200",
  },
];

const STAT_META: Array<{ key: keyof Overview; label: string; icon: string; tone: string }> = [
  { key: "classes", label: "Classes", icon: "🏫", tone: "bg-sky-100 text-sky-800" },
  { key: "students", label: "Children", icon: "🧒", tone: "bg-emerald-100 text-emerald-800" },
  { key: "activities", label: "Activities", icon: "🎲", tone: "bg-violet-100 text-violet-800" },
  { key: "assignments", label: "Assignments", icon: "📌", tone: "bg-amber-100 text-amber-800" },
  { key: "results", label: "Completed runs", icon: "✅", tone: "bg-rose-100 text-rose-800" },
];

export default function TeacherDashboardPage() {
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      window.location.replace("/teacher/login");
      return;
    }
    setStaff(session);

    void (async () => {
      const res = await fetch("/api/teacher/overview", {
        headers: { authorization: `Bearer ${session.token}` },
      });
      if (res.status === 401 || res.status === 403) {
        clearStaffSession();
        window.location.replace("/teacher/login");
        return;
      }
      if (res.ok) setOverview((await res.json()) as Overview);
    })();
  }, []);

  if (!staff) {
    return (
      <section className="bp-card mx-auto max-w-2xl p-8 text-center">
        <p className="text-lg font-bold text-slate-600">Loading…</p>
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-6xl flex-col gap-5">
      <div className="bp-card bp-rise relative overflow-hidden p-6 md:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(520px_240px_at_90%_-10%,#e0f2fe,transparent_70%)]"
        />
        <div className="relative">
          <span className="bp-chip bg-indigo-100 text-indigo-800">PPDK USM · Teacher</span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
            Welcome, {staff.user.name}
          </h1>
          <p className="mt-1 text-base font-medium text-slate-500">
            Everything your classes are working on, in one calm place.
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {STAT_META.map((stat) => (
              <div key={stat.key} className="bp-card-soft flex items-center gap-3 p-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${stat.tone}`}
                  aria-hidden
                >
                  {stat.icon}
                </span>
                <div className="min-w-0">
                  <dt className="truncate text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                    {stat.label}
                  </dt>
                  <dd className="text-2xl font-extrabold leading-tight text-slate-900">
                    {overview ? overview[stat.key] : "—"}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-[0.14em] text-slate-500">
          Jump back in
        </h2>
        <div className="bp-stagger grid gap-4 sm:grid-cols-2">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="bp-card bp-card-hover flex items-center gap-4 p-5"
            >
              <span
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-2xl ring-2 ${link.tint}`}
                aria-hidden
              >
                {link.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-extrabold text-slate-800">{link.label}</span>
                <span className="mt-0.5 block text-sm font-medium text-slate-500">
                  {link.detail}
                </span>
              </span>
              <span aria-hidden className="text-2xl text-slate-300">
                →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
