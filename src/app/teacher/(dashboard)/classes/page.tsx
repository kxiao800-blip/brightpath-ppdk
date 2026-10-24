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
 * and system-generated class codes. Admins create a class and choose its
 * teacher; teachers only see the classes assigned to them and hand the class
 * code to their children.
 */

interface ClassSummary {
  id: string;
  name: string;
  classCode: string;
  studentCount: number;
  teacher: { id: string; name: string } | null;
}

interface TeacherOption {
  id: string;
  name: string;
  email: string;
  role: "teacher" | "admin";
}

export default function ClassesPage() {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [classes, setClasses] = useState<ClassSummary[] | null>(null);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [newName, setNewName] = useState("");
  const [newTeacherId, setNewTeacherId] = useState("");
  const [busy, setBusy] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      router.replace("/teacher/login");
      return;
    }
    setStaff(session);
  }, [router]);

  const loadTeachers = useCallback(
    async (token: string) => {
      const res = await fetch("/api/teacher/teachers", {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const accounts = (await res.json()) as TeacherOption[];
      setTeachers(accounts.filter((account) => account.role === "teacher"));
    },
    [],
  );

  useEffect(() => {
    if (staff?.user.role === "admin") void loadTeachers(staff.token);
  }, [staff, loadTeachers]);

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
        body: JSON.stringify({
          name: newName,
          teacherId: newTeacherId || null,
        }),
      });
      const data = (await res.json()) as ClassSummary & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not create the class");
        return;
      }
      setNewName("");
      setNewTeacherId("");
      await load(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  }

  async function changeTeacher(classId: string, teacherId: string) {
    if (!staff) return;
    setError(null);
    setAssigningId(classId);
    try {
      const res = await fetch(`/api/teacher/classes/${classId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${staff.token}`,
        },
        body: JSON.stringify({ teacherId: teacherId || null }),
      });
      const data = (await res.json()) as ClassSummary & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not assign the teacher");
        return;
      }
      setClasses((current) =>
        current
          ? current.map((klass) =>
              klass.id === classId ? { ...klass, teacher: data.teacher } : klass,
            )
          : current,
      );
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setAssigningId(null);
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
          <select
            value={newTeacherId}
            onChange={(e) => setNewTeacherId(e.target.value)}
            aria-label="Class teacher"
            className="rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-sky-500 focus:outline-none"
          >
            <option value="">No teacher yet</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </select>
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
              className="flex flex-col gap-3 rounded-3xl bg-white p-6 shadow"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Link href={`/teacher/classes/${klass.id}`} className="min-w-0">
                  <h2 className="text-xl font-bold text-slate-800 hover:text-sky-700">
                    {klass.name}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {klass.studentCount} student{klass.studentCount === 1 ? "" : "s"}
                    {" · "}
                    {klass.teacher ? klass.teacher.name : "No teacher yet"}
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
              </div>
              {staff.user.role === "admin" && (
                <label className="flex flex-col gap-1 text-sm text-slate-600 sm:flex-row sm:items-center sm:gap-3">
                  <span>Teacher</span>
                  <select
                    value={klass.teacher?.id ?? ""}
                    disabled={assigningId === klass.id}
                    onChange={(e) => void changeTeacher(klass.id, e.target.value)}
                    className="rounded-xl border-2 border-slate-300 px-3 py-2 text-base focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">No teacher yet</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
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
