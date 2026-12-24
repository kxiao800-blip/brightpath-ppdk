"use client";

import type { StudentReportRow as StudentRow, ClassReport } from "@/lib/services/reports";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import AvatarPhoto from "@/app/components/avatar-photo";
import StaffLoading from "@/app/components/staff-loading";

/**
 * Class report (T8.2, PRD F8): three-layer colour coding so a teacher can
 * spot the children who need attention within ten seconds. Levels are
 * computed server-side; the UI only sorts them (red first).
 *
 * Deliberately no "N items not synced" wording anywhere: a teacher's browser
 * cannot know what is still queued on a child's tablet.
 */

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
  red: { ring: "border-l-clay", dot: "bg-clay", label: "Needs attention" },
  yellow: { ring: "border-l-sun", dot: "bg-sun", label: "Getting there" },
  green: { ring: "border-l-leaf", dot: "bg-leaf", label: "On track" },
  none: { ring: "border-l-[#9db3b9]", dot: "bg-[#9db3b9]", label: "Nothing assigned" },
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
    return <StaffLoading />;
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Class report</h1>
          <p className="mt-1 text-soft">
            Children with under 60% completion or 14 days of inactivity appear first.
          </p>
        </div>
        <label className="flex min-w-0 max-w-full items-center gap-2 text-[0.9375rem] font-semibold">
          Class
          <select
            value={classId}
            onChange={(event) => setClassId(event.target.value)}
            className="bp-field"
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
        <p role="alert" className="bp-note bp-note-error">
          {error}
        </p>
      )}

      {report && (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {(["red", "yellow", "green", "none"] as const).map((level) => (
              <span
                key={level}
                className="bp-panel grid grid-cols-[auto_1fr] items-center gap-2 px-3 py-3 text-sm font-semibold sm:flex sm:px-4"
              >
                <span className={`h-3 w-3 rounded-full ${LEVEL_STYLES[level].dot}`} />
                {LEVEL_STYLES[level].label}
                <strong className="col-span-2 text-2xl tabular-nums sm:ml-auto sm:text-xl">{report.summary[level]}</strong>
              </span>
            ))}
          </div>

          {sortedStudents.length === 0 ? (
            <p className="rounded-3xl bg-white p-8 text-center text-soft shadow">
              This class has no children yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {sortedStudents.map((student) => {
                const style = LEVEL_STYLES[student.level];
                return (
                  <li
                    key={student.id}
                    className={`bp-report flex flex-wrap items-center gap-3 rounded-2xl border-l-4 bg-white p-4 sm:gap-5 sm:p-5 ${style.ring}`}
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-sun-wash text-3xl">
                      <AvatarPhoto avatar={student.avatar} photoUrl={student.photoUrl} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 break-words font-bold text-ink">
                        {student.displayName}
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-soft">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                          {style.label}
                        </span>
                      </p>
                      <p className="text-sm text-soft">
                        {student.completedCount}/{student.assignedCount} activities, {student.totalStars} stars. {activityText(student)}
                      </p>
                      <div className="mt-2 h-2 w-full max-w-xs overflow-hidden rounded-full bg-mist">
                        <div
                          className={`bp-meter h-full rounded-full ${style.dot}`}
                          style={{ width: `${Math.min(100, student.progressPercent)}%` }}
                        />
                      </div>
                    </div>
                    <Link
                      href={`/teacher/students/${student.id}`}
                      className="bp-btn"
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
