"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import { avatarEmoji } from "@/lib/avatar";

/**
 * Student detail (T8.2 + T8.5 + T8.3, PRD F8/F9):
 *  - totals and per-activity best stars
 *  - append-only history labelled with the revision answered at, plus the
 *    offline-backfill badge; editing or deleting content never rewrites it
 *  - both unbind modes: guided (sync first) and forced (password + warning)
 */

interface StudentReportActivity {
  assignmentId: string;
  activityId: string;
  titleEn: string;
  titleMs: string | null;
  engineType: string;
  difficulty: string;
  currentRevision: number;
  activityDeleted: boolean;
  bestStars: number;
  completed: boolean;
  attempts: number;
  lastCompletedAt: string | null;
}

interface HistoryEntry {
  resultId: string;
  assignmentId: string;
  activityTitle: string;
  activityRevision: number;
  stars: number;
  correctCount: number;
  totalItems: number;
  durationMs: number;
  completedAt: string;
  syncedFrom: "ONLINE" | "OFFLINE_SYNC";
}

interface StudentReport {
  student: {
    id: string;
    displayName: string;
    avatar: string;
    photoUrl: string | null;
    className: string;
    classId: string;
    bound: boolean;
  };
  totals: {
    assignedCount: number;
    completedCount: number;
    progressPercent: number;
    totalStars: number;
    lastActiveAt: string | null;
    daysInactive: number | null;
    level: "green" | "yellow" | "red" | "none";
  };
  activities: StudentReportActivity[];
  history: HistoryEntry[];
}

const LEVEL_STYLES: Record<StudentReport["totals"]["level"], { dot: string; label: string }> = {
  red: { dot: "bg-rose-500", label: "Needs attention" },
  yellow: { dot: "bg-amber-400", label: "Getting there" },
  green: { dot: "bg-emerald-500", label: "On track" },
  none: { dot: "bg-slate-300", label: "Nothing assigned" },
};

function starsText(stars: number): string {
  return "★".repeat(stars) + "☆".repeat(Math.max(0, 3 - stars));
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TeacherStudentDetailPage() {
  const params = useParams<{ studentId: string }>();
  const studentId = params?.studentId;
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [report, setReport] = useState<StudentReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [unbindMode, setUnbindMode] = useState<"SAFE" | "FORCE" | null>(null);
  const [password, setPassword] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      window.location.replace("/teacher/login");
      return;
    }
    setStaff(session);
  }, []);

  const load = useCallback(
    async (token: string, id: string) => {
      const res = await fetch(`/api/teacher/reports/${id}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        clearStaffSession();
        window.location.replace("/teacher/login");
        return;
      }
      if (!res.ok) {
        setError("Could not load this student's report.");
        return;
      }
      setReport((await res.json()) as StudentReport);
    },
    [],
  );

  useEffect(() => {
    if (staff && studentId) void load(staff.token, studentId);
  }, [staff, studentId, load]);

  async function unbind(skipSync: boolean) {
    if (!staff || !studentId || !unbindMode) return;
    setError(null);
    setNotice(null);

    if (unbindMode === "SAFE" && skipSync) {
      const confirmed = window.confirm(
        "Saved work still waiting on the tablet will be lost. Unbind anyway?",
      );
      if (!confirmed) return;
    }
    if (unbindMode === "FORCE" && !acknowledged) return;

    setBusy(true);
    try {
      const res = await fetch("/api/teacher/bindings/unbind", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${staff.token}`,
        },
        body: JSON.stringify({
          studentId,
          mode: unbindMode,
          password: unbindMode === "FORCE" ? password : undefined,
          skipSync: unbindMode === "SAFE" ? skipSync : undefined,
          acknowledgeLoss: unbindMode === "FORCE" ? acknowledged : skipSync,
        }),
      });
      const data = (await res.json()) as { error?: string; unboundAt?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not unbind this tablet");
        return;
      }
      setNotice(
        "Tablet unbound. Learning history and stars are still here — the student can bind a new tablet from the class code.",
      );
      setUnbindMode(null);
      setPassword("");
      setAcknowledged(false);
      await load(staff.token, studentId);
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

  if (error && !report) {
    return (
      <section className="mx-auto flex max-w-2xl flex-col items-center gap-4 rounded-3xl bg-white p-8 text-center shadow">
        <p role="alert" className="text-lg font-semibold text-rose-700">
          {error}
        </p>
        <Link href="/teacher/reports" className="font-bold text-sky-700 hover:underline">
          Back to reports
        </Link>
      </section>
    );
  }

  if (!report) {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl bg-white p-8 text-center shadow">
        <p className="text-lg font-semibold text-slate-700">Loading report…</p>
      </section>
    );
  }

  const level = LEVEL_STYLES[report.totals.level];

  return (
    <section className="mx-auto flex max-w-4xl flex-col gap-6">
      <Link
        href="/teacher/reports"
        className="text-sm font-semibold text-sky-700 hover:underline"
      >
        ← Class report
      </Link>

      <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-white p-6 shadow">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.5rem] bg-amber-50 text-5xl ring-4 ring-amber-200">
          {report.student.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={report.student.photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden>{avatarEmoji(report.student.avatar)}</span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-slate-800">
            {report.student.displayName}
            <span className={`h-3 w-3 rounded-full ${level.dot}`} />
            <span className="text-xs font-semibold text-slate-500">{level.label}</span>
          </h1>
          <p className="text-sm text-slate-600">
            {report.student.className} ·{" "}
            {report.student.bound ? "Tablet bound" : "No tablet bound"} · Active{" "}
            {report.totals.daysInactive === null
              ? "never"
              : report.totals.daysInactive === 0
                ? "today"
                : `${report.totals.daysInactive} day${report.totals.daysInactive === 1 ? "" : "s"} ago`}
          </p>
        </div>
        <div className="flex gap-6 text-center">
          <div>
            <p className="text-2xl font-bold text-slate-800">{report.totals.totalStars}</p>
            <p className="text-xs text-slate-500">stars</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">
              {report.totals.completedCount}/{report.totals.assignedCount}
            </p>
            <p className="text-xs text-slate-500">activities done</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{report.totals.progressPercent}%</p>
            <p className="text-xs text-slate-500">completion</p>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-100 px-4 py-3 text-rose-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-100 px-4 py-3 text-emerald-800">
          {notice}
        </p>
      )}

      <div className="rounded-3xl bg-white p-6 shadow">
        <h2 className="mb-3 text-lg font-bold text-slate-700">Activities</h2>
        {report.activities.length === 0 ? (
          <p className="text-slate-600">Nothing assigned yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Activity</th>
                  <th className="py-2 pr-3">Best</th>
                  <th className="py-2 pr-3">Tries</th>
                  <th className="py-2 pr-3">Last played</th>
                  <th className="py-2">Version</th>
                </tr>
              </thead>
              <tbody>
                {report.activities.map((activity) => (
                  <tr key={activity.assignmentId} className="border-b border-slate-100">
                    <td className="py-3 pr-3">
                      <span className="font-semibold text-slate-800">
                        {activity.titleEn}
                      </span>
                      {activity.activityDeleted && (
                        <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600">
                          Deleted
                        </span>
                      )}
                      <span className="block text-xs text-slate-500">
                        {activity.engineType.replace("_", " ").toLowerCase()} ·{" "}
                        {activity.difficulty.toLowerCase()}
                      </span>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-amber-500">
                      {starsText(activity.bestStars)}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">{activity.attempts}</td>
                    <td className="py-3 pr-3 text-slate-600">
                      {formatDate(activity.lastCompletedAt)}
                    </td>
                    <td className="py-3 text-slate-600">v{activity.currentRevision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-3xl bg-white p-6 shadow">
        <h2 className="mb-3 text-lg font-bold text-slate-700">
          History (newest first)
        </h2>
        <p className="mb-3 text-xs text-slate-500">
          Each row keeps the content version the child answered at. Editing or
          deleting an activity never changes past rows.
        </p>
        {report.history.length === 0 ? (
          <p className="text-slate-600">No practice runs yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Completed</th>
                  <th className="py-2 pr-3">Activity</th>
                  <th className="py-2 pr-3">Version</th>
                  <th className="py-2 pr-3">Stars</th>
                  <th className="py-2 pr-3">Correct</th>
                  <th className="py-2">Source</th>
                </tr>
              </thead>
              <tbody>
                {report.history.map((entry) => (
                  <tr key={entry.resultId} className="border-b border-slate-100">
                    <td className="py-3 pr-3 text-slate-600">
                      {formatDate(entry.completedAt)}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-slate-800">
                      {entry.activityTitle}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">v{entry.activityRevision}</td>
                    <td className="py-3 pr-3 whitespace-nowrap text-amber-500">
                      {starsText(entry.stars)}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">
                      {entry.correctCount}/{entry.totalItems}
                    </td>
                    <td className="py-3">
                      {entry.syncedFrom === "OFFLINE_SYNC" ? (
                        <span className="rounded-full bg-sky-100 px-2 py-1 text-xs font-bold text-sky-700">
                          Offline sync
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Online</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-3xl bg-white p-6 shadow">
        <h2 className="text-lg font-bold text-slate-700">Tablet</h2>
        {!report.student.bound ? (
          <p className="mt-2 text-slate-600">
            No tablet is bound. The student can bind one with the class code and
            a teacher confirmation.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-600">
              Ask the student to open the app while online first — anything still
              saved on the tablet uploads then, and stars are complete.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setUnbindMode("SAFE");
                  setPassword("");
                  setAcknowledged(false);
                }}
                className="min-h-12 rounded-xl bg-sky-700 px-5 text-sm font-bold text-white transition active:scale-95"
              >
                Safe unbind (child is here)
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnbindMode("FORCE");
                  setPassword("");
                  setAcknowledged(false);
                }}
                className="min-h-12 rounded-xl bg-rose-100 px-5 text-sm font-bold text-rose-700 transition active:scale-95"
              >
                Force unbind (tablet lost)
              </button>
            </div>
          </>
        )}

        {unbindMode === "SAFE" && report.student.bound && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-sky-50 p-4">
            <p className="text-sm font-semibold text-sky-900">
              Confirm the tablet has been opened online and shows no pending
              work, then unbind.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void unbind(false)}
                className="min-h-12 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white transition active:scale-95 disabled:opacity-40"
              >
                {busy ? "Unbinding…" : "It has synced — unbind"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void unbind(true)}
                className="min-h-12 rounded-xl bg-amber-100 px-5 text-sm font-bold text-amber-800 transition active:scale-95 disabled:opacity-40"
              >
                Skip sync and unbind
              </button>
              <button
                type="button"
                onClick={() => setUnbindMode(null)}
                className="min-h-12 rounded-xl bg-white px-5 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {unbindMode === "FORCE" && report.student.bound && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-rose-50 p-4">
            <p className="text-sm font-semibold text-rose-900">
              Use this only when the tablet is lost or broken. This cannot be
              undone. Stars and history stay; only the device link is removed.
            </p>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your teacher password"
              autoComplete="off"
              className="min-h-12 rounded-xl border-2 border-rose-300 bg-white px-4 text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-rose-900">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
                className="h-5 w-5 accent-rose-700"
              />
              I understand this tablet cannot be used for this student again.
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy || !password || !acknowledged}
                onClick={() => void unbind(false)}
                className="min-h-12 rounded-xl bg-rose-700 px-5 text-sm font-bold text-white transition active:scale-95 disabled:opacity-40"
              >
                {busy ? "Unbinding…" : "Force unbind"}
              </button>
              <button
                type="button"
                onClick={() => setUnbindMode(null)}
                className="min-h-12 rounded-xl bg-white px-5 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
