"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";

/**
 * Teacher dashboard shell (T2.1). Every page under /teacher except the login
 * page (which lives outside this route group) renders inside this guarded
 * layout:
 *  - no/expired staff session on mount  -> redirect to /teacher/login
 *  - session expiring while in use      -> periodic check redirects to login
 *  - explicit sign-out button in the header (PRD F1 teacher session isolation)
 */

const EXPIRY_CHECK_MS = 15_000;

export default function TeacherDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffSession | null>(null);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      router.replace("/teacher/login");
      return;
    }
    setStaff(session);

    // Watch for expiry while the dashboard stays open (T2.1 acceptance:
    // expired session redirects to the login page).
    const timer = window.setInterval(() => {
      if (!getStaffSession()) {
        window.clearInterval(timer);
        router.replace("/teacher/login");
      }
    }, EXPIRY_CHECK_MS);
    return () => window.clearInterval(timer);
  }, [router]);

  function signOut() {
    clearStaffSession();
    router.replace("/");
  }

  if (!staff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-xl font-semibold text-slate-700">Loading…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-sky-900 px-6 py-4 text-white">
        <div className="flex items-center gap-6">
          <Link href="/teacher" className="text-lg font-bold">
            BrightPath · Teacher
          </Link>
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/teacher" className="text-sky-100 transition hover:text-white">
              Overview
            </Link>
            <Link href="/teacher/classes" className="text-sky-100 transition hover:text-white">
              Classes
            </Link>
            <Link
              href="/teacher/assignments"
              className="text-sky-100 transition hover:text-white"
            >
              Assign
            </Link>
            <Link href="/teacher/reports" className="text-sky-100 transition hover:text-white">
              Reports
            </Link>
            <Link href="/teacher/content" className="text-sky-100 transition hover:text-white">
              Content
            </Link>
            {staff.user.role === "admin" && (
              <Link
                href="/teacher/teachers"
                className="text-sky-100 transition hover:text-white"
              >
                Teachers
              </Link>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-sky-100">
            {staff.user.name} ({staff.user.role})
          </span>
          <button
            type="button"
            onClick={signOut}
            className="min-h-10 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white transition active:scale-95"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
