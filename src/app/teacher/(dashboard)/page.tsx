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
  { href: "/teacher/classes", label: "Classes", detail: "Class codes, children and device binding" },
  { href: "/teacher/assignments", label: "Assign", detail: "Send an activity to one child or a whole class" },
  { href: "/teacher/content", label: "Content", detail: "Create and edit pairing, listening, counting and puzzle packs" },
  { href: "/teacher/reports", label: "Reports", detail: "Stars, completions and per-activity history" },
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
      <section className="mx-auto max-w-2xl rounded-3xl bg-white p-8 text-center shadow">
        <p className="text-lg font-semibold text-slate-700">Loading…</p>
      </section>
    );
  }

  const stats: Array<{ key: keyof Overview; label: string }> = [
    { key: "classes", label: "Classes" },
    { key: "students", label: "Children" },
    { key: "activities", label: "Activities" },
    { key: "assignments", label: "Assignments" },
    { key: "results", label: "Completed runs" },
  ];

  return (
    <section className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="rounded-3xl bg-white p-8 shadow">
        <h1 className="text-2xl font-bold text-slate-800">Welcome, {staff.user.name}</h1>
        <p className="mt-1 text-slate-600">
          Everything your classes are working on, in one place.
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.key} className="rounded-2xl bg-sky-50 p-4 text-center">
              <dt className="text-xs font-bold uppercase tracking-wide text-sky-700">
                {stat.label}
              </dt>
              <dd className="mt-1 text-3xl font-extrabold text-slate-800">
                {overview ? overview[stat.key] : "—"}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-3xl bg-white p-6 shadow transition hover:shadow-lg"
          >
            <p className="text-lg font-bold text-slate-800">{link.label}</p>
            <p className="mt-1 text-sm text-slate-600">{link.detail}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
