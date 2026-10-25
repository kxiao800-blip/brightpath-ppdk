"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import { avatarEmoji } from "@/lib/avatar";

/**
 * Assign activities (T8.1, PRD F7): pick from the shared library (preset or
 * teacher-created), choose a difficulty, tick any number of students, assign.
 * Re-assigning the same activity to the same child is idempotent and only
 * updates the difficulty, so stars never double count.
 */

interface ContentLibraryItem {
  id: string;
  titleEn: string;
  titleMs: string | null;
  engineType: string;
  source: string;
  revision: number;
  questionCount: number;
  coverImageUrl: string | null;
  assignedCount: number;
}

interface ClassRow {
  id: string;
  name: string;
  classCode: string;
}

interface StudentRow {
  id: string;
  displayName: string;
  avatar: string;
  photoUrl: string | null;
  bound: boolean;
}

const ENGINE_LABELS: Record<string, string> = {
  PAIRING: "Picture and word",
  LISTEN_PICK: "Listen and pick",
  COUNTING: "Count and pick",
  PUZZLE: "Puzzle",
};

export default function AssignPage() {
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [library, setLibrary] = useState<ContentLibraryItem[]>([]);
  const [classId, setClassId] = useState("");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [activityId, setActivityId] = useState("");
  const [difficulty, setDifficulty] = useState<"EASY" | "NORMAL">("NORMAL");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      window.location.replace("/teacher/login");
      return;
    }
    setStaff(session);
  }, []);

  const loadLibrary = useCallback(async (token: string) => {
    const res = await fetch("/api/teacher/activities", {
      headers: { authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      clearStaffSession();
      window.location.replace("/teacher/login");
      return;
    }
    if (!res.ok) {
      setError("Could not load the activity library.");
      return;
    }
    setLibrary((await res.json()) as ContentLibraryItem[]);
  }, []);

  const loadClasses = useCallback(async (token: string) => {
    const res = await fetch("/api/teacher/classes", {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      setError("Could not load classes.");
      return;
    }
    const data = (await res.json()) as { id: string; name: string; classCode: string }[];
    setClasses(data);
    if (data.length > 0) setClassId((current) => current || data[0].id);
  }, []);

  useEffect(() => {
    if (!staff) return;
    void loadLibrary(staff.token);
    void loadClasses(staff.token);
  }, [staff, loadLibrary, loadClasses]);

  useEffect(() => {
    if (!staff || !classId) return;
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/teacher/students?classId=${classId}`, {
        headers: { authorization: `Bearer ${staff.token}` },
      });
      if (!res.ok) {
        if (!cancelled) setError("Could not load the class roster.");
        return;
      }
      const data = (await res.json()) as { students: StudentRow[] };
      if (cancelled) return;
      setStudents(data.students);
      setSelectedStudentIds((current) =>
        current.filter((id) => data.students.some((student) => student.id === id)),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [staff, classId]);

  const selectedActivity = useMemo(
    () => library.find((item) => item.id === activityId) ?? null,
    [library, activityId],
  );

  function toggleStudent(id: string) {
    setSelectedStudentIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function assign() {
    if (!staff || !activityId || selectedStudentIds.length === 0) return;
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const res = await fetch("/api/teacher/assignments", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${staff.token}`,
        },
        body: JSON.stringify({ activityId, studentIds: selectedStudentIds, difficulty }),
      });
      const data = (await res.json()) as {
        assignedCount?: number;
        updatedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not assign the activity");
        return;
      }
      const created = data.assignedCount ?? 0;
      const updated = data.updatedCount ?? 0;
      setMessage(
        `Assigned “${selectedActivity?.titleEn ?? "activity"}” — ${created} new, ${updated} difficulty update${updated === 1 ? "" : "s"}.`,
      );
      setSelectedStudentIds([]);
      await loadLibrary(staff.token);
    } catch {
      setError("Cannot reach the server. Check the internet connection.");
    } finally {
      setBusy(false);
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
    <section className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Assign activities</h1>
        <p className="text-sm text-slate-600">
          Children see new cards the next time their tablet is online — or right
          after an offline tablet syncs.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-rose-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-xl bg-emerald-100 px-4 py-3 text-emerald-800">
          {message}
        </p>
      )}

      <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-700">1 · Pick an activity</h2>
          <Link
            href="/teacher/content"
            className="text-sm font-semibold text-sky-700 hover:underline"
          >
            Create your own →
          </Link>
        </div>
        {library.length === 0 ? (
          <p className="text-slate-600">No activities yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {library.map((item) => {
              const active = item.id === activityId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivityId(item.id)}
                  aria-pressed={active}
                  className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${
                    active
                      ? "border-sky-600 bg-sky-50"
                      : "border-slate-200 bg-slate-50 hover:border-sky-300"
                  }`}
                >
                  {item.coverImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.coverImageUrl}
                      alt=""
                      className="h-14 w-14 rounded-xl bg-white object-contain p-1"
                    />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-white text-2xl">
                      🎧
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-slate-800">
                      {item.titleEn}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {ENGINE_LABELS[item.engineType] ?? item.engineType} ·{" "}
                      {item.questionCount} questions · v{item.revision}
                    </span>
                    <span className="block text-xs text-slate-400">
                      {item.source === "PRESET" ? "Preset" : "Created by teachers"} ·{" "}
                      {item.assignedCount} assigned
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold text-slate-700">Difficulty</span>
          {(["EASY", "NORMAL"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setDifficulty(level)}
              aria-pressed={difficulty === level}
              className={`min-h-12 rounded-xl px-5 text-sm font-bold transition ${
                difficulty === level
                  ? "bg-sky-700 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {level === "EASY" ? "Easy · 2 choices" : "Normal · 3 choices"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-700">2 · Choose students</h2>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            Class
            <select
              value={classId}
              onChange={(event) => setClassId(event.target.value)}
              className="min-h-12 rounded-xl border-2 border-slate-300 px-3 text-sm"
            >
              {classes.map((klass) => (
                <option key={klass.id} value={klass.id}>
                  {klass.name} ({klass.classCode})
                </option>
              ))}
            </select>
          </label>
        </div>

        {students.length === 0 ? (
          <p className="text-slate-600">This class has no students yet.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {students.map((student) => {
              const checked = selectedStudentIds.includes(student.id);
              return (
                <label
                  key={student.id}
                  className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-2 transition ${
                    checked
                      ? "border-sky-600 bg-sky-50"
                      : "border-slate-200 bg-slate-50 hover:border-sky-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleStudent(student.id)}
                    className="h-6 w-6 accent-sky-700"
                  />
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-amber-50 text-2xl ring-2 ring-amber-200">
                    {student.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={student.photoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span aria-hidden>{avatarEmoji(student.avatar)}</span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-800">
                      {student.displayName}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {student.bound ? "Tablet bound" : "No tablet yet"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedStudentIds(students.map((student) => student.id))}
            className="min-h-12 rounded-xl bg-slate-200 px-5 text-sm font-bold text-slate-700"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => setSelectedStudentIds([])}
            className="min-h-12 rounded-xl bg-slate-200 px-5 text-sm font-bold text-slate-700"
          >
            Clear
          </button>
          <button
            type="button"
            disabled={busy || !activityId || selectedStudentIds.length === 0}
            onClick={assign}
            className="min-h-14 flex-1 rounded-xl bg-emerald-600 px-6 text-lg font-bold text-white transition active:scale-95 disabled:opacity-40"
          >
            {busy
              ? "Assigning…"
              : `Assign to ${selectedStudentIds.length} student${selectedStudentIds.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </section>
  );
}
