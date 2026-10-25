"use client";

import { useState } from "react";
import { clearStaffSession } from "@/lib/staff-session";
import { clearDeviceToken, getOrCreateDeviceToken } from "@/lib/offline/device-token";
import { clearOfflineData } from "@/lib/offline/cache";
import { clearStoredSession } from "@/lib/session/student-session";

/**
 * "Leave this tablet": a child cannot sign out alone — a teacher must enter
 * their own email and password. On success the device binding is released,
 * local caches are wiped and the app returns to the entry screen, where the
 * next child enters the class code again.
 */
export default function LeaveTablet({ studentName }: { studentName?: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setError(null);
  }

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      const deviceToken = await getOrCreateDeviceToken();
      if (!deviceToken) {
        setError("This tablet is not bound yet.");
        return;
      }
      const res = await fetch("/api/session/exit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ deviceToken, email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not sign out.");
        return;
      }

      await clearDeviceToken();
      clearStoredSession();
      await clearOfflineData().catch(() => undefined);
      clearStaffSession();
      window.location.replace("/");
    } catch {
      setError("Cannot reach the server. Connect this tablet to the internet.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Grown-ups: sign out this tablet"
        className="flex min-h-12 items-center gap-2 rounded-full bg-white/85 px-4 text-sm font-bold text-slate-600 shadow-sm transition hover:bg-white active:scale-95"
      >
        <span aria-hidden>🔒</span>
        Grown-ups
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-title"
        >
          <div className="bp-card w-full max-w-md p-6">
            <h2 id="leave-title" className="text-2xl font-extrabold text-slate-800">
              Grown-ups only
            </h2>
            <p className="mt-2 text-sm font-semibold text-slate-600">
              Enter a teacher&apos;s email and password to let another child use
              this tablet.
            </p>

            <p className="mt-3 rounded-2xl bg-amber-100 px-4 py-3 text-sm font-bold text-amber-800">
              {studentName ?? "This child"} will need the class code again to
              start. Stars already saved are kept.
            </p>

            <label className="mt-4 block">
              <span className="bp-label">Teacher email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="off"
                className="bp-input mt-1"
                placeholder="teacher@school.test"
              />
            </label>
            <label className="mt-3 block">
              <span className="bp-label">Password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="off"
                className="bp-input mt-1"
                placeholder="Password"
              />
            </label>

            {error && (
              <p role="alert" className="bp-banner mt-4 rounded-2xl bg-rose-100 px-4 py-3 text-sm font-bold text-rose-700">
                {error}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={close}
                disabled={busy}
                className="min-h-14 flex-1 rounded-full bg-slate-200 px-5 text-base font-bold text-slate-700 transition active:scale-95 disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={signOut}
                disabled={busy || !email.trim() || !password}
                className="min-h-14 flex-1 rounded-full bg-gradient-to-br from-indigo-600 to-sky-600 px-5 text-base font-extrabold text-white shadow-lg shadow-indigo-900/25 transition active:scale-95 disabled:opacity-40"
              >
                {busy ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
