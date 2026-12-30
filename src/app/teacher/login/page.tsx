"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveStaffSession } from "@/lib/staff-session";
import { Icon } from "../../components/icons";
import Scenery from "../../components/scenery";
import { USMBrand } from "../../components/usm-brand";

/**
 * Teacher login (adult gate, F2/T2.1 minimal). Successful login stores the
 * staff JWT in sessionStorage only (teacher session, never mixed with the
 * student session). The identifier may be an email or a staff ID (A1 §1.3.1).
 */

export default function TeacherLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/teacher/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: identifier, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        expiresAt?: number;
        user?: {
          name: string;
          role: "teacher" | "admin";
          photoUrl?: string | null;
        };
        error?: string;
      };
      if (!res.ok || !data.token || !data.expiresAt || !data.user) {
        setError(data.error ?? "Login failed");
        return;
      }
      saveStaffSession({
        token: data.token,
        expiresAt: data.expiresAt,
        user: {
          name: data.user.name,
          role: data.user.role,
          photoUrl: data.user.photoUrl ?? null,
        },
      });
      const next = new URLSearchParams(window.location.search).get("next");
      const staffPage = next && /^\/teacher\/(classes|students|content|assignments|reports)(\/[a-zA-Z0-9_-]+)?$/.test(next);
      const adminPage = next === "/teacher/teachers" && data.user.role === "admin";
      router.replace(next && (staffPage || adminPage) ? next : "/teacher");
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="bp-page relative flex flex-col items-center justify-center gap-6 overflow-hidden px-5 py-8">
      <Scenery />
      <form
        className="bp-card bp-login bp-rise relative flex w-full max-w-md flex-col gap-5 p-7 sm:p-9"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <USMBrand onWhite />
        <div>
          <h1 className="text-3xl font-bold">Teacher sign in</h1>
          <p className="mt-1 text-soft">For PPDK staff accounts only.</p>
        </div>

        <label>
          <span className="bp-label">Email or staff ID</span>
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            className="bp-field"
          />
        </label>

        <label>
          <span className="bp-label">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="off"
            className="bp-field"
          />
        </label>

        {error && (
          <p role="alert" className="bp-note bp-note-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !identifier.trim() || !password}
          className="bp-btn bp-btn-primary min-h-14 text-lg"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => router.replace("/")}
          className="bp-btn bp-btn-quiet"
        >
          <Icon name="back" className="h-5 w-5" /> Back to the child’s tablet
        </button>
      </form>
    </main>
  );
}
