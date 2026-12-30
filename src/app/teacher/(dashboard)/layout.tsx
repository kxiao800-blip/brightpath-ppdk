"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import { Icon, type IconName } from "../../components/icons";
import StaffLoading from "../../components/staff-loading";
import { USMBrand } from "../../components/usm-brand";

/**
 * Teacher dashboard shell (T2.1). Every page under /teacher except the login
 * page (which lives outside this route group) renders inside this guarded
 * layout:
 *  - no/expired staff session on mount  -> redirect to /teacher/login
 *  - session expiring while in use      -> periodic check redirects to login
 *  - explicit sign-out button in the header (PRD F1 teacher session isolation)
 */

const EXPIRY_CHECK_MS = 15_000;

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

const NAV: NavItem[] = [
  { href: "/teacher", label: "Overview", icon: "overview" },
  { href: "/teacher/classes", label: "Classes", icon: "people" },
  { href: "/teacher/content", label: "Content", icon: "content" },
  { href: "/teacher/assignments", label: "Assign", icon: "assign" },
  { href: "/teacher/reports", label: "Reports", icon: "report" },
];
const ADMIN_NAV: NavItem = { href: "/teacher/teachers", label: "Teachers", icon: "teacher" };

export default function TeacherDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [staff, setStaff] = useState<StaffSession | null>(null);

  useEffect(() => {
    const login = "/teacher/login?next=" + encodeURIComponent(pathname);
    const session = getStaffSession();
    if (!session) {
      router.replace(login);
      return;
    }
    setStaff(session);

    // Watch for expiry while the dashboard stays open (T2.1 acceptance:
    // expired session redirects to the login page).
    const timer = window.setInterval(() => {
      if (!getStaffSession()) {
        window.clearInterval(timer);
        router.replace(login);
      }
    }, EXPIRY_CHECK_MS);
    return () => window.clearInterval(timer);
  }, [pathname, router]);

  function signOut() {
    clearStaffSession();
    router.replace("/");
  }

  if (!staff) {
    return (
      <div className="bp-page flex items-center justify-center">
        <StaffLoading />
      </div>
    );
  }

  const initials = staff.user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItems = staff.user.role === "admin" ? [...NAV, ADMIN_NAV] : NAV;

  return (
    <div className="bp-page bp-staff lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="bp-rail z-30 flex flex-col gap-3 bg-white px-4 py-3 max-lg:sticky max-lg:top-0 max-lg:border-b max-lg:border-line lg:sticky lg:top-0 lg:h-dvh lg:gap-8 lg:border-r lg:border-line lg:px-5 lg:py-6">
        <div className="flex items-center justify-between gap-3">
          <USMBrand onWhite />
          <button type="button" onClick={signOut} className="bp-btn bp-btn-quiet lg:hidden">
            <Icon name="signOut" className="h-5 w-5" /> Sign out
          </button>
        </div>

        <nav
          aria-label="Teacher sections"
          className="bp-nav -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:flex-col"
        >
          {navItems.map((item) => {
            const active =
              item.href === "/teacher"
                ? pathname === "/teacher"
                : pathname.startsWith(item.href) ||
                  (item.href === "/teacher/reports" && pathname.startsWith("/teacher/students"));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 shrink-0 items-center gap-3 rounded-xl px-4 font-medium transition-colors ${
                  active ? "bg-lake text-white" : "text-soft hover:bg-lake-wash hover:text-ink"
                }`}
              >
                <Icon name={item.icon} className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden flex-col gap-3 border-t border-line pt-5 lg:flex">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-lake-wash font-semibold text-lake-deep">
              {staff.user.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={staff.user.photoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                initials || "T"
              )}
            </span>
            <span className="min-w-0 leading-snug">
              <span className="block truncate font-semibold">{staff.user.name}</span>
              <span className="block text-sm capitalize text-soft">{staff.user.role}</span>
            </span>
          </div>
          <button type="button" onClick={signOut} className="bp-btn">
            <Icon name="signOut" className="h-5 w-5" /> Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-9">
        <div key={pathname} className="bp-workspace mx-auto w-full max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
