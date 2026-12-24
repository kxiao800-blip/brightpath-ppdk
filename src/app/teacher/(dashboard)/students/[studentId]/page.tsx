"use client";

import type { StudentReport } from "@/lib/services/reports";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import AvatarPhoto from "@/app/components/avatar-photo";
import { Icon, StarRow } from "@/app/components/icons";
import { ENGINE_LABELS } from "@/lib/engine-labels";
import StaffLoading from "@/app/components/staff-loading";

/**
 * Student detail (T8.2 + T8.5 + T8.3, PRD F8/F9):
 *  - totals and per-activity best stars
 *  - append-only history labelled with the revision answered at, plus the
 *    offline-backfill badge; editing or deleting content never rewrites it
 *  - both unbind modes: guided (sync first) and forced (password + warning)
 */

const LEVEL_STYLES: Record<StudentReport["totals"]["level"], { dot: string; label: string }> = {
  red: { dot: "bg-clay", label: "Needs attention" },
  yellow: { dot: "bg-sun", label: "Getting there" },
  green: { dot: "bg-leaf", label: "On track" },
  none: { dot: "bg-[#9db3b9]", label: "Nothing assigned" },
};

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
        "Tablet unbound. Learning history and stars are still here, and the child can bind a new tablet from the class code.",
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
    return <StaffLoading />;
  }

  if (error && !report) {
    return (
      <section className="bp-panel flex flex-col items-center gap-4 p-10 text-center">
        <p role="alert" className="text-lg font-semibold text-clay">
          {error}
        </p>
        <Link href="/teacher/reports" className="font-bold text-lake hover:underline">
          Back to reports
        </Link>
      </section>
    );
  }

  if (!report) {
    return <StaffLoading />;
  }

  const level = LEVEL_STYLES[report.totals.level];

  return (
    <section className="flex flex-col gap-6">
      <Link
        href="/teacher/reports"
        className="bp-btn bp-btn-quiet self-start"
      >
        <Icon name="back" className="h-5 w-5" /> Class report
      </Link>

      <div className="flex flex-wrap items-center gap-4 bp-panel p-6">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.5rem] bg-sun-wash text-5xl">
          <AvatarPhoto avatar={report.student.avatar} photoUrl={report.student.photoUrl} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-3xl font-bold">
            {report.student.displayName}
            <span className={`h-3 w-3 rounded-full ${level.dot}`} />
            <span className="text-sm font-semibold text-soft">{level.label}</span>
          </h1>
          <p className="mt-1 text-soft">
            {report.student.className},{" "}
            {report.student.bound ? "has a tablet" : "no tablet"}, active{" "}
            {report.totals.daysInactive === null
              ? "never"
              : report.totals.daysInactive === 0
                ? "today"
                : `${report.totals.daysInactive} day${report.totals.daysInactive === 1 ? "" : "s"} ago`}
          </p>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 text-center sm:w-auto sm:gap-6">
          <div>
            <p className="text-3xl font-bold">{report.totals.totalStars}</p>
            <p className="text-sm text-soft">stars</p>
          </div>
          <div>
            <p className="text-3xl font-bold">
              {report.totals.completedCount}/{report.totals.assignedCount}
            </p>
            <p className="text-sm text-soft">activities done</p>
          </div>
          <div>
            <p className="text-3xl font-bold">{report.totals.progressPercent}%</p>
            <p className="text-sm text-soft">completion</p>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="bp-note bp-note-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="bp-note bp-note-ok">
          {notice}
        </p>
      )}

      <div className="bp-panel p-6">
        <h2 className="mb-3 text-xl font-semibold">Activities</h2>
        {report.activities.length === 0 ? (
          <p className="text-soft">Nothing assigned yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-sm text-soft">
                  <th className="py-2 pr-3">Activity</th>
                  <th className="py-2 pr-3">Best</th>
                  <th className="py-2 pr-3">Tries</th>
                  <th className="py-2 pr-3">Last played</th>
                  <th className="py-2">Version</th>
                </tr>
              </thead>
              <tbody>
                {report.activities.map((activity) => (
                  <tr key={activity.assignmentId} className="border-b border-line">
                    <td className="py-3 pr-3">
                      <span className="font-semibold text-ink">
                        {activity.titleEn}
                      </span>
                      {activity.activityDeleted && (
                        <span className="ml-2 rounded-full bg-line px-2 py-0.5 text-sm font-bold text-soft">
                          Deleted
                        </span>
                      )}
                      <span className="block text-sm text-soft">
                        {ENGINE_LABELS[activity.engineType] ?? activity.engineType},{" "}
                        {activity.difficulty.toLowerCase()}
                      </span>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-sun-deep">
                      <StarRow count={activity.bestStars} className="h-5 w-5" />
                    </td>
                    <td className="py-3 pr-3 text-soft">{activity.attempts}</td>
                    <td className="py-3 pr-3 text-soft">
                      {formatDate(activity.lastCompletedAt)}
                    </td>
                    <td className="py-3 text-soft">v{activity.currentRevision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bp-panel p-6">
        <h2 className="mb-3 text-xl font-semibold">
          Practice history
        </h2>
        <p className="mb-3 text-sm text-soft">
          Each row keeps the content version the child answered at. Editing or
          deleting an activity never changes past rows.
        </p>
        {report.history.length === 0 ? (
          <p className="text-soft">No practice runs yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-sm text-soft">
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
                  <tr key={entry.resultId} className="border-b border-line">
                    <td className="py-3 pr-3 text-soft">
                      {formatDate(entry.completedAt)}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-ink">
                      {entry.activityTitle}
                    </td>
                    <td className="py-3 pr-3 text-soft">v{entry.activityRevision}</td>
                    <td className="py-3 pr-3 whitespace-nowrap text-sun-deep">
                      <StarRow count={entry.stars} className="h-5 w-5" />
                    </td>
                    <td className="py-3 pr-3 text-soft">
                      {entry.correctCount}/{entry.totalItems}
                    </td>
                    <td className="py-3">
                      {entry.syncedFrom === "OFFLINE_SYNC" ? (
                        <span className="rounded-full bg-lake-wash px-2 py-1 text-sm font-bold text-lake">
                          Synced later
                        </span>
                      ) : (
                        <span className="text-sm text-soft">Online</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bp-panel p-6">
        <h2 className="text-xl font-semibold">Tablet</h2>
        {!report.student.bound ? (
          <p className="mt-2 text-soft">
            No tablet is bound. The student can bind one with the class code and
            a teacher confirmation.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-soft">
              Ask the student to open the app while online first: anything still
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
                className="bp-btn bp-btn-primary"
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
                className="bp-btn bp-btn-danger"
              >
                Force unbind (tablet lost)
              </button>
            </div>
          </>
        )}

        {unbindMode === "SAFE" && report.student.bound && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-lake-wash p-4">
            <p className="text-sm font-semibold text-ink">
              Confirm the tablet has been opened online and shows no pending
              work, then unbind.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void unbind(false)}
                className="bp-btn bp-btn-primary"
              >
                {busy ? "Unbinding…" : "It has synced, unbind"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void unbind(true)}
                className="bp-btn"
              >
                Skip sync and unbind
              </button>
              <button
                type="button"
                onClick={() => setUnbindMode(null)}
                className="bp-btn"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {unbindMode === "FORCE" && report.student.bound && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-clay-wash p-4">
            <p className="text-sm font-semibold text-ink">
              Use this only when the tablet is lost or broken. This cannot be
              undone. Stars and history stay; only the device link is removed.
            </p>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your teacher password"
              autoComplete="off"
              className="bp-field"
            />
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
                className="h-5 w-5 accent-clay"
              />
              I understand this tablet cannot be used for this student again.
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy || !password || !acknowledged}
                onClick={() => void unbind(false)}
                className="bp-btn bp-btn-danger"
              >
                {busy ? "Unbinding…" : "Force unbind"}
              </button>
              <button
                type="button"
                onClick={() => setUnbindMode(null)}
                className="bp-btn"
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
