"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import StaffLoading from "@/app/components/staff-loading";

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
    return <StaffLoading />;
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Classes</h1>

      {staff.user.role === "admin" && (
        <div className="bp-panel grid items-end gap-4 p-5 md:grid-cols-[1fr_1fr_auto]">
          <label className="min-w-0">
            <span className="bp-label">New class name</span>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter a name"
              maxLength={60}
              className="bp-field"
            />
          </label>
          <label className="min-w-0">
            <span className="bp-label">Class teacher</span>
            <select
              value={newTeacherId}
              onChange={(e) => setNewTeacherId(e.target.value)}
              className="bp-field"
            >
              <option value="">No teacher yet</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={busy || newName.trim().length === 0}
            onClick={createClass}
            className="bp-btn bp-btn-primary"
          >
            {busy ? "Creating…" : "Create class"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="bp-note bp-note-error">
          {error}
        </p>
      )}

      {classes === null ? (
        <p className="text-soft">Loading classes…</p>
      ) : classes.length === 0 ? (
        <p className="text-soft">No classes yet.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {classes.map((klass) => (
            <li
              key={klass.id}
              className="flex flex-col gap-3 bp-panel p-6"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Link href={`/teacher/classes/${klass.id}`} className="min-w-0">
                  <h2 className="text-xl font-bold text-ink hover:text-lake">
                    {klass.name}
                  </h2>
                  <p className="text-sm text-soft">
                    {klass.studentCount} {klass.studentCount === 1 ? "child" : "children"}
                    {", "}
                    {klass.teacher ? klass.teacher.name : "No teacher yet"}
                  </p>
                </Link>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => copyCode(klass.classCode)}
                    title="Copy class code"
                    className="bp-btn text-lg tracking-widest"
                  >
                    {copied === klass.classCode ? "Copied!" : klass.classCode}
                  </button>
                  <Link
                    href={`/teacher/classes/${klass.id}`}
                    className="bp-btn bp-btn-primary"
                  >
                    Open
                  </Link>
                </div>
              </div>
              {staff.user.role === "admin" && (
                <label className="flex flex-col gap-1 border-t border-line pt-3 text-sm text-soft sm:flex-row sm:items-center sm:gap-3">
                  <span>Teacher</span>
                  <select
                    value={klass.teacher?.id ?? ""}
                    disabled={assigningId === klass.id}
                    onChange={(e) => void changeTeacher(klass.id, e.target.value)}
                    className="bp-field sm:max-w-xs"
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

      <p className="text-sm text-soft">
        Students enter the class code when binding their device for the first
        time.
      </p>
    </section>
  );
}
