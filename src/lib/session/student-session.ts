import {
  clearDeviceToken,
  getOrCreateDeviceToken,
} from "@/lib/offline/device-token";

/**
 * Student session client (PRD F1): resolve deviceToken -> short-lived student
 * JWT, stored in sessionStorage for the tab session. The student PWA never
 * stores teacher credentials.
 *
 * When resolution returns 401 the binding is gone (unbind takes effect
 * server-side immediately, PRD F9), so local identity is wiped and the user
 * is guided back to the binding flow.
 */

const SESSION_KEY = "brightpath.student_session";

export interface StudentSession {
  token: string;
  expiresAt: number;
  student: { displayName: string; avatar: string };
}

export function getStoredSession(): StudentSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudentSession;
    if (
      !parsed.token ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt < Date.now()
    ) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function storeSession(session: StudentSession): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

/**
 * Resolve outcome:
 *  - ok:      server issued a session; it is stored and returned
 *  - unbound: server rejected the token (never bound or unbound) — local
 *             identity is wiped, guide the user to the binding flow
 *  - offline: network failed — keep whatever was stored before (M7 adds
 *             the full offline login path)
 */
export type ResolveOutcome =
  | { status: "ok"; session: StudentSession }
  | { status: "unbound" }
  | { status: "offline"; session: StudentSession | null };

export async function resolveAndStoreSession(): Promise<ResolveOutcome> {
  const deviceToken = await getOrCreateDeviceToken();
  if (!deviceToken) return { status: "offline", session: getStoredSession() };

  let res: Response;
  try {
    res = await fetch("/api/session/resolve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deviceToken }),
    });
  } catch {
    return { status: "offline", session: getStoredSession() };
  }

  if (!res.ok) {
    // Binding no longer valid server-side: wipe local identity (PRD §8).
    await clearDeviceToken();
    clearStoredSession();
    return { status: "unbound" };
  }

  const session = (await res.json()) as StudentSession;
  storeSession(session);
  return { status: "ok", session };
}
