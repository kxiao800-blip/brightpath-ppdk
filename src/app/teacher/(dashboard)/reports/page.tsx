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
 * Class report (T8.2, PRD F8): three-layer colour coding so a teacher can
 * spot the children who need attention within ten seconds. Levels are
 * computed server-side; the UI only sorts them (red first).
 *
 * Deliberately no "N items not synced" wording anywhere: a teacher's browser
 * cannot know what is still queued on a child's tablet.
 */

interface StudentRow {
  id: string;
  displayName: string;
  avatar: string;
  photoUrl: string | null;
  bound: boolean;
  assignedCount: number;
  completedCount: number;
  progressPercent: number;
  totalStars: number;
  lastActiveAt: string | null;
  daysInactive: number | null;
  level: "green" | "yellow" | "red" | "none";
}

interface ClassReport {
  classId: string;
  className: string;
  classCode: string;
  summary: { green: number; yellow: number; red: number; none: number };
  students: StudentRow[];
}

interface ClassRow {
  id: string;
  name: string;
  classCode: string;
}

const LEVEL_ORDER: Record<StudentRow["level"], number> = {
  red: 0,
  yellow: 1,
  green: 2,
  none: 3,
};

const LEVEL_STYLES: Record<StudentRow["level"], { ring: string; dot: string; label: string }> = {
  red: { ring: "border-l-rose-500", dot: "bg-rose-500", label: "Needs attention" },
  yellow: { ring: "border-l-amber-400", dot: "bg-amber-400", label: "Getting there" },
  green: { ring: "border-l-emerald-500", dot: "bg-emerald-500", label: "On track" },
  none: { ring: "border-l-slate-300", dot: "bg-slate-300", label: "Nothing assigned" },
};

function activityText(row: StudentRow): string {
  if (row.assignedCount === 0) return "No activities assigned yet";
  if (row.daysInactive === null) return "Never opened on a tablet";
  if (row.daysInactive === 0) return "Active today";
  return `Active ${row.daysInactive} day${row.daysInactive === 1 ? "" : "s"} ago`;
}

export default function ReportsPage() {
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [classId, setClassId] = useState("");
  const [report, setReport] = useState<ClassReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      window.location.replace("/teacher/login");
      return;
    }
    setStaff(session);
  }, []);

  useEffect(() => {
    if (!staff) return;
    (async () => {
      const res = await fetch("/api/teacher/classes", {
        headers: { authorization: `Bearer ${staff.token}` },
      });
      if (!res.ok) {
        setError("Could not load classes.");
        return;
      }
      const data = (await res.json()) as ClassRow[];
      setClasses(data);
      if (data.length > 0) setClassId((current) => current || data[0].id);
    })();
  }, [staff]);

  const load = useCallback(
    async (token: string, id: string) => {
      const res = await fetch(`/api/teacher/reports?classId=${id}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        clearStaffSession();
        window.location.replace("/teacher/login");
        return;
      }
      if (!res.ok) {
        setError("Could not load the class report.");
        return;
      }
      setReport((await res.json()) as ClassReport);
    },
    [],
  );

  useEffect(() => {
    if (!staff || !classId) return;
    void load(staff.token, classId);
  }, [staff, classId, load]);

  const sortedStudents = useMemo(() => {
    if (!report) return [];
    return [...report.students].sort((a, b) => {
      const levelDiff = LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level];
      if (levelDiff !== 0) return levelDiff;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [report]);

  if (!staff) {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl bg-white p-8 text-center shadow">
        <p className="text-lg font-semibold text-slate-700">Loading…</p>
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Class report</h1>
          <p className="text-sm text-slate-600">
            Red rows need a teacher&apos;s attention first. A child turns red
            below 60% completion or after 14 quiet days.
          </p>
        </div>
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

      {error && (
        <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-rose-700">
          {error}
        </p>
      )}

      {report && (
        <>
          <div className="flex flex-wrap gap-3">
            {(["red", "yellow", "green", "none"] as const).map((level) => (
              <span
                key={level}
                className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow"
              >
                <span className={`h-3 w-3 rounded-full ${LEVEL_STYLES[level].dot}`} />
                {LEVEL_STYLES[level].label}: {report.summary[level]}
              </span>
            ))}
          </div>

          {sortedStudents.length === 0 ? (
            <p className="rounded-3xl bg-white p-8 text-center text-slate-600 shadow">
              This class has no students yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {sortedStudents.map((student) => {
                const style = LEVEL_STYLES[student.level];
                return (
                  <li
                    key={student.id}
                    className={`flex flex-wrap items-center gap-4 rounded-2xl border-l-8 bg-white p-4 shadow ${style.ring}`}
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-amber-50 text-3xl ring-2 ring-amber-200">
                      {student.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={student.photoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span aria-hidden>{avatarEmoji(student.avatar)}</span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-bold text-slate-800">
                        {student.displayName}
                        <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                        <span className="text-xs font-semibold text-slate-500">
                          {style.label}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {student.completedCount}/{student.assignedCount} activities ·{" "}
                        {student.totalStars} stars · {activityText(student)}
                      </p>
                      <div className="mt-2 h-2 w-full max-w-xs overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full ${style.dot}`}
                          style={{ width: `${Math.min(100, student.progressPercent)}%` }}
                        />
                      </div>
                    </div>
                    <Link
                      href={`/teacher/students/${student.id}`}
                      className="min-h-12 rounded-xl bg-slate-200 px-5 py-3 text-sm font-bold text-slate-700 transition active:scale-95"
                    >
                      Open
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
