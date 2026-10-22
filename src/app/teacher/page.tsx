"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Teacher dashboard placeholder (M2 builds the real one). Guarded by the
 * staff session; includes the explicit sign-out required by PRD F1
 * (teacher session isolation).
 */
const STAFF_KEY = "brightpath.staff_session";

interface StaffSession {
  token: string;
  expiresAt: number;
  user: { name: string; role: string };
}

export default function TeacherDashboardPage() {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffSession | null>(null);

  useEffect(() => {
    let session: StaffSession | null = null;
    try {
      const raw = window.sessionStorage.getItem(STAFF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StaffSession;
        if (parsed.token && parsed.expiresAt > Date.now()) session = parsed;
      }
    } catch {
      session = null;
    }
    if (!session) {
      router.replace("/teacher/login");
      return;
    }
    setStaff(session);
  }, [router]);

  if (!staff) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-xl font-semibold text-slate-700">Loading…</p>
      </main>
    );
  }

  function signOut() {
    window.sessionStorage.removeItem(STAFF_KEY);
    router.replace("/");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-100 p-8">
      <h1 className="text-3xl font-bold text-slate-800">
        Teacher dashboard — {staff.user.name} ({staff.user.role})
      </h1>
      <p className="text-slate-600">Class, student and content management arrive in M2/M8.</p>
      <button
        type="button"
        onClick={signOut}
        className="min-h-14 rounded-xl bg-rose-600 px-8 text-lg font-bold text-white transition active:scale-95"
      >
        Sign out
      </button>
    </main>
  );
}
