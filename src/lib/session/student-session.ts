import {
  clearDeviceToken,
  getOrCreateDeviceToken,
} from "@/lib/offline/device-token";
import {
  cacheIdentity,
  clearOfflineData,
} from "@/lib/offline/cache";

/**
 * Student session client (PRD F1): resolve deviceToken -> short-lived student
 * JWT, stored in sessionStorage for the tab session. The student PWA never
 * stores teacher credentials.
 *
 * When resolution returns 401 the binding is gone (unbind takes effect
 * server-side immediately, PRD F9), so local identity is wiped and the user
 * is guided back to the binding flow.
 *
 * Offline start (T7.1): a fully closed app loses sessionStorage, so the last
 * known student identity is also cached in IndexedDB. With no network the
 * login page can still show that child's avatar and let them work through
 * downloaded activities; the JWT is absent (token = null) and uploads are
 * queued for later (T7.3).
 */

const SESSION_KEY = "brightpath.student_session";
const OFFLINE_SESSION_MS = 12 * 60 * 60 * 1000;

export interface StudentSession {
  /** null in offline mode: no server-issued JWT is available. */
  token: string | null;
  expiresAt: number;
  student: { displayName: string; avatar: string; photoUrl?: string | null };
  offline?: boolean;
}

export function getStoredSession(): StudentSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudentSession;
    if (
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt < Date.now() ||
      !parsed.student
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

  if (res.status === 401 || res.status === 403) {
    // Binding no longer valid server-side: wipe local identity (PRD §8).
    await clearDeviceToken();
    clearStoredSession();
    await clearOfflineData().catch(() => undefined);
    return { status: "unbound" };
  }

  if (!res.ok) {
    // Server trouble is not an unbind: keep the local session for a retry.
    return { status: "offline", session: getStoredSession() };
  }

  const session = (await res.json()) as StudentSession;
  storeSession(session);
  await cacheIdentity(session.student).catch(() => undefined);
  return { status: "ok", session };
}

/**
 * Builds a local-only session from the cached identity when the app starts
 * fully offline (cold start in airplane mode).
 */
export function offlineSessionFromIdentity(identity: {
  displayName: string;
  avatar: string;
  photoUrl?: string | null;
}): StudentSession {
  return {
    token: null,
    expiresAt: Date.now() + OFFLINE_SESSION_MS,
    student: identity,
    offline: true,
  };
}

/**
 * Exchange the device token again without sending the child back to the entry
 * screen. Used when an API answers 401 with an expired JWT: the binding is
 * still valid, so a fresh session keeps the current activity on screen.
 */
export async function recoverStudentSession(): Promise<StudentSession | null> {
  const outcome = await resolveAndStoreSession();
  if (outcome.status === "ok") return outcome.session;
  if (outcome.status === "offline") return outcome.session;
  return null;
}

/**
 * Student API call with one transparent session retry. A 401 usually means
 * the 12-hour JWT expired while the tab stayed open; resolving the binding
 * again avoids the "tap a card and get bounced to the login screen" loop.
 * Callers still handle a second 401 (unbind) by wiping and redirecting.
 */
export async function studentFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const session = getStoredSession();
  if (!session?.token) {
    const recovered = await recoverStudentSession();
    if (!recovered?.token) return fetch(input, init);
    return fetch(input, {
      ...init,
      headers: { ...(init.headers ?? {}), authorization: `Bearer ${recovered.token}` },
    });
  }

  const build = (token: string): RequestInit => ({
    ...init,
    headers: { ...(init.headers ?? {}), authorization: `Bearer ${token}` },
  });

  const first = await fetch(input, build(session.token));
  if (first.status !== 401) return first;

  const recovered = await recoverStudentSession();
  if (!recovered?.token) return first;
  return fetch(input, build(recovered.token));
}
