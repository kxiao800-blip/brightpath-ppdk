"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import { USMBrand, USMFooter } from "../../components/usm-brand";

/**
 * Teacher dashboard shell (T2.1). Every page under /teacher except the login
 * page (which lives outside this route group) renders inside this guarded
 * layout:
 *  - no/expired staff session on mount  -> redirect to /teacher/login
 *  - session expiring while in use      -> periodic check redirects to login
 *  - explicit sign-out button in the header (PRD F1 teacher session isolation)
 */

const EXPIRY_CHECK_MS = 15_000;

const NAV = [
  { href: "/teacher", label: "Overview" },
  { href: "/teacher/classes", label: "Classes" },
  { href: "/teacher/assignments", label: "Assign" },
  { href: "/teacher/reports", label: "Reports" },
  { href: "/teacher/content", label: "Content" },
];

export default function TeacherDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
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
      <div className="bp-sky-page flex min-h-screen items-center justify-center">
        <p className="text-xl font-extrabold text-slate-600">Loading…</p>
      </div>
    );
  }

  const initials = staff.user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItems = staff.user.role === "admin" ? [...NAV, { href: "/teacher/teachers", label: "Teachers" }] : NAV;

  return (
    <div className="bp-sky-page flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 bg-gradient-to-r from-indigo-900 via-sky-800 to-sky-700 text-white shadow-lg shadow-sky-900/20">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <USMBrand tone="light" compact />
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3">
              {staff.user.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={staff.user.photoUrl}
                  alt=""
                  className="h-9 w-9 rounded-full object-cover ring-2 ring-white/60"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-300 text-sm font-extrabold text-indigo-900">
                  {initials || "T"}
                </span>
              )}
              <span className="text-sm font-bold">
                {staff.user.name}
                <span className="ml-1 font-medium text-sky-100/70">({staff.user.role})</span>
              </span>
            </span>
            <button
              type="button"
              onClick={signOut}
              className="min-h-10 rounded-full bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-rose-500 active:scale-95"
            >
              Sign out
            </button>
          </div>
        </div>

        <nav
          aria-label="Teacher sections"
          className="mx-auto flex w-full max-w-7xl items-center gap-1 overflow-x-auto px-3 pb-2 md:px-5"
        >
          {navItems.map((item) => {
            const active =
              item.href === "/teacher"
                ? pathname === "/teacher"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition ${
                  active
                    ? "bg-white text-indigo-900 shadow"
                    : "text-sky-100/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">{children}</main>

      <USMFooter className="px-4 pb-5 pt-2" />
    </div>
  );
}
