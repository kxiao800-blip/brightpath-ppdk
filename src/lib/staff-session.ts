/**
 * Client-side staff (teacher/admin) session storage (PRD F1, T2.1).
 *
 * The staff JWT lives in sessionStorage only — never localStorage — so the
 * teacher session dies with the browser tab and is never mixed with the
 * student session. parseStaffSession is pure (unit-tested): an expired or
 * malformed stored session counts as "no session", which is what drives the
 * dashboard layout's redirect to /teacher/login.
 */

export const STAFF_KEY = "brightpath.staff_session";

export interface StaffSession {
  token: string;
  expiresAt: number; // epoch ms, from the login response
  user: { name: string; role: "teacher" | "admin"; photoUrl?: string | null };
}

/** Pure parser: validates shape and expiry. Null when missing/expired/malformed. */
export function parseStaffSession(raw: string | null): StaffSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StaffSession>;
    const { token, expiresAt, user } = parsed;
    if (typeof token !== "string" || token.length === 0) return null;
    if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) return null;
    if (
      !user ||
      typeof user.name !== "string" ||
      (user.role !== "teacher" && user.role !== "admin")
    ) {
      return null;
    }
    if (user.photoUrl !== undefined && user.photoUrl !== null && typeof user.photoUrl !== "string") {
      return null;
    }
    if (expiresAt <= Date.now()) return null; // expired -> treat as signed out
    return { token, expiresAt, user };
  } catch {
    return null;
  }
}

/** Read the current staff session, or null when absent/expired. SSR-safe. */
export function getStaffSession(): StaffSession | null {
  if (typeof window === "undefined") return null;
  return parseStaffSession(window.sessionStorage.getItem(STAFF_KEY));
}

export function saveStaffSession(session: StaffSession): void {
  window.sessionStorage.setItem(STAFF_KEY, JSON.stringify(session));
}

export function clearStaffSession(): void {
  window.sessionStorage.removeItem(STAFF_KEY);
}
