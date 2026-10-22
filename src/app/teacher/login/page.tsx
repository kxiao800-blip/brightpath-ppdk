"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveStaffSession } from "@/lib/staff-session";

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
        user?: { name: string; role: "teacher" | "admin" };
        error?: string;
      };
      if (!res.ok || !data.token || !data.expiresAt || !data.user) {
        setError(data.error ?? "Login failed");
        return;
      }
      saveStaffSession({
        token: data.token,
        expiresAt: data.expiresAt,
        user: { name: data.user.name, role: data.user.role },
      });
      router.replace("/teacher");
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-8">
      <div className="flex w-full max-w-sm flex-col gap-5 rounded-3xl bg-white p-8 shadow-lg">
        <h1 className="text-center text-2xl font-bold text-slate-800">Teacher sign in</h1>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="off"
          className="rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-sky-500 focus:outline-none"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete="off"
          className="rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-sky-500 focus:outline-none"
        />
        <button
          type="button"
          disabled={busy || !email || !password}
          onClick={submit}
          className="min-h-14 rounded-xl bg-sky-700 text-lg font-bold text-white transition active:scale-95 disabled:opacity-40"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => router.replace("/")}
          className="min-h-10 rounded-xl text-sm font-semibold text-slate-500 transition hover:text-slate-700"
        >
          Back to student login
        </button>
        {error && (
          <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-center text-rose-700">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
