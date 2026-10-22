"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";

/**
 * Class management (T2.2, PRD F11): list classes with their student counts
 * and system-generated class codes; admins can create new classes. The
 * class code is the entry ticket students use in the binding flow.
 */

interface ClassSummary {
  id: string;
  name: string;
  classCode: string;
  studentCount: number;
}

export default function ClassesPage() {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [classes, setClasses] = useState<ClassSummary[] | null>(null);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      router.replace("/teacher/login");
      return;
    }
    setStaff(session);
  }, [router]);

  const load = useCallback(async (token: string) => {
    const res = await fetch("/api/teacher/classes", {
      headers: { authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      clearStaffSession();
      router.replace("/teacher/login");
      return;
    }
    if (!res.ok) {
      setError("Could not load classes. Please retry.");
      return;
    }
    setClasses((await res.json()) as ClassSummary[]);
  }, [router]);

  useEffect(() => {
    if (staff) void load(staff.token);
  }, [staff, load]);

  async function createClass() {
    if (!staff) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/teacher/classes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${staff.token}`,
        },
        body: JSON.stringify({ name: newName }),
      });
      const data = (await res.json()) as ClassSummary & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not create the class");
        return;
      }
      setNewName("");
      await load(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      // Clipboard unavailable — the code stays visible as plain text.
    }
  }

  if (!staff) {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl bg-white p-8 text-center shadow">
        <p className="text-lg font-semibold text-slate-700">Loading…</p>
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-bold text-slate-800">Classes</h1>

      {staff.user.role === "admin" && (
        <div className="flex flex-col gap-3 rounded-3xl bg-white p-6 shadow sm:flex-row">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New class name"
            maxLength={60}
            className="flex-1 rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-sky-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || newName.trim().length === 0}
            onClick={createClass}
            className="min-h-14 rounded-xl bg-sky-700 px-6 text-lg font-bold text-white transition active:scale-95 disabled:opacity-40"
          >
            {busy ? "Creating…" : "Create class"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-rose-700">
          {error}
        </p>
      )}

      {classes === null ? (
        <p className="text-slate-600">Loading classes…</p>
      ) : classes.length === 0 ? (
        <p className="text-slate-600">No classes yet.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {classes.map((klass) => (
            <li
              key={klass.id}
              className="flex flex-col gap-2 rounded-3xl bg-white p-6 shadow sm:flex-row sm:items-center sm:justify-between"
            >
              <Link href={`/teacher/classes/${klass.id}`} className="min-w-0">
                <h2 className="text-xl font-bold text-slate-800 hover:text-sky-700">
                  {klass.name}
                </h2>
                <p className="text-sm text-slate-500">
                  {klass.studentCount} student{klass.studentCount === 1 ? "" : "s"}
                </p>
              </Link>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => copyCode(klass.classCode)}
                  title="Copy class code"
                  className="rounded-xl bg-slate-100 px-4 py-3 font-mono text-lg font-bold tracking-widest text-sky-800 transition hover:bg-sky-100"
                >
                  {copied === klass.classCode ? "Copied!" : klass.classCode}
                </button>
                <Link
                  href={`/teacher/classes/${klass.id}`}
                  className="min-h-12 rounded-xl bg-sky-700 px-4 py-3 text-sm font-bold text-white transition active:scale-95"
                >
                  Students
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm text-slate-500">
        Students enter the class code when binding their device for the first
        time.
      </p>
    </section>
  );
}
