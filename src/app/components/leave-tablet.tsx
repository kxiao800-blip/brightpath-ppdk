"use client";

import { useState } from "react";
import { clearStaffSession } from "@/lib/staff-session";
import { clearDeviceToken, getOrCreateDeviceToken } from "@/lib/offline/device-token";
import { clearOfflineData } from "@/lib/offline/cache";
import { clearStoredSession } from "@/lib/session/student-session";
import { Icon } from "./icons";

/**
 * "Leave this tablet": a child cannot sign out alone — a teacher must enter
 * their own email (or staff ID) and password. On success the device binding is released,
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
        className="bp-glass flex min-h-14 items-center gap-2 rounded-full px-4 text-base font-medium text-soft"
      >
        <Icon name="lock" className="h-6 w-6" />
        <span className="hidden sm:inline">Grown-ups</span>
      </button>

      {open && (
        <div
          className="bp-overlay fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-lake-deep/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-title"
        >
          <form
            className="bp-card bp-dialog w-full max-w-md p-7 shadow-none"
            onSubmit={(event) => {
              event.preventDefault();
              void signOut();
            }}
          >
            <h2 id="leave-title" className="text-2xl font-bold">
              Sign out this tablet
            </h2>
            <p className="mt-2 text-base text-soft">
              A teacher signs out {studentName ?? "this child"} so another child can use the
              tablet. Stars already saved are kept. The class code is needed to start again.
            </p>

            <label className="mt-5 block">
              <span className="bp-label">Email or staff ID</span>
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                className="bp-field"
              />
            </label>
            <label className="mt-4 block">
              <span className="bp-label">Password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="off"
                className="bp-field"
              />
            </label>

            {error && (
              <p role="alert" className="bp-note bp-note-error mt-4">
                {error}
              </p>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button type="button" onClick={close} disabled={busy} className="bp-btn min-h-14">
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !email.trim() || !password}
                className="bp-btn bp-btn-primary min-h-14"
              >
                {busy ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
