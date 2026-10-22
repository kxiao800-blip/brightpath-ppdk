"use client";

import { useEffect, useState } from "react";
import { getStaffSession, type StaffSession } from "@/lib/staff-session";

/**
 * Dashboard home (T2.1). Guard, header and sign-out live in the (dashboard)
 * layout; M2 module pages (classes, students, teacher accounts) will join the
 * shell's navigation as they land.
 */
export default function TeacherDashboardPage() {
  const [staff, setStaff] = useState<StaffSession | null>(null);

  useEffect(() => {
    setStaff(getStaffSession());
  }, []);

  if (!staff) {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl bg-white p-8 text-center shadow">
        <p className="text-lg font-semibold text-slate-700">Loading…</p>
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-4 rounded-3xl bg-white p-8 shadow">
      <h1 className="text-2xl font-bold text-slate-800">
        Welcome, {staff.user.name}
      </h1>
      <p className="text-slate-600">
        Class management, student profiles and teacher accounts arrive through
        this milestone (M2).
      </p>
    </section>
  );
}
