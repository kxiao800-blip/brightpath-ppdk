"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveStaffSession } from "@/lib/staff-session";
import { USMBrand, USMFooter } from "../../components/usm-brand";

/**
 * Teacher login (adult gate, F2/T2.1 minimal). Successful login stores the
 * staff JWT in sessionStorage only (teacher session, never mixed with the
 * student session).
 */

export default function TeacherLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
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
        body: JSON.stringify({ email, password }),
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
      router.replace("/teacher");
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="bp-sky-page flex min-h-screen flex-col items-center justify-center gap-6 px-5 py-8">
      <div className="bp-card bp-rise grid w-full max-w-4xl overflow-hidden md:grid-cols-[1.05fr_1fr]">
        <aside className="hidden flex-col justify-between gap-8 bg-gradient-to-br from-indigo-800 via-sky-700 to-sky-500 p-9 text-white md:flex">
          <USMBrand tone="light" />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-100/80">
              Teacher workspace
            </p>
            <h2 className="mt-2 text-3xl font-extrabold leading-tight">
              Plan, assign and follow every child.
            </h2>
            <p className="mt-3 max-w-sm text-sm font-medium text-sky-100/85">
              Classes, picture packs, reports and devices — all in one calm place
              built with PPDK USM.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold text-sky-100/90">
            <span className="rounded-full bg-white/15 px-3 py-1">Classes</span>
            <span className="rounded-full bg-white/15 px-3 py-1">Assignments</span>
            <span className="rounded-full bg-white/15 px-3 py-1">Reports</span>
            <span className="rounded-full bg-white/15 px-3 py-1">Content</span>
          </div>
        </aside>

        <div className="flex flex-col gap-4 p-7 sm:p-9">
          <div className="md:hidden">
            <USMBrand compact />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">
              Teacher sign in
            </h1>
            <p className="mt-1 text-sm font-medium text-slate-500">
              Only staff accounts can enter this area.
            </p>
          </div>

          <label className="mt-2">
            <span className="bp-label">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@school.test"
              autoComplete="off"
              className="bp-input mt-1"
            />
          </label>

          <label>
            <span className="bp-label">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="off"
              className="bp-input mt-1"
            />
          </label>

          <button
            type="button"
            disabled={busy || !email || !password}
            onClick={submit}
            className="mt-1 min-h-16 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-lg font-extrabold text-white shadow-lg shadow-indigo-900/25 transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>

          <button
            type="button"
            onClick={() => router.replace("/")}
            className="min-h-12 rounded-full text-sm font-bold text-slate-500 transition hover:text-slate-800"
          >
            ← Back to the child&apos;s tablet
          </button>

          {error && (
            <p
              role="alert"
              className="bp-banner rounded-2xl bg-rose-100 px-4 py-3 text-center text-sm font-bold text-rose-700"
            >
              {error}
            </p>
          )}
        </div>
      </div>

      <USMFooter />
    </main>
  );
}
