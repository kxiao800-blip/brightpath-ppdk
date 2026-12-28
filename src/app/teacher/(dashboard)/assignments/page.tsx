"use client";

import type { ContentLibraryItem } from "@/lib/services/assignments";
import { useLibraryFilter } from "@/app/components/library-filter";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  clearStaffSession,
  getStaffSession,
  type StaffSession,
} from "@/lib/staff-session";
import AvatarPhoto from "@/app/components/avatar-photo";
import ActivityPicture from "@/app/components/activity-picture";
import { areaOf, CategoryTag } from "@/app/components/category";
import { ENGINE_LABELS } from "@/lib/engine-labels";
import StaffLoading from "@/app/components/staff-loading";

/**
 * Assign activities (T8.1, PRD F7): pick one or more from the shared library (preset or
 * teacher-created), choose a difficulty, tick any number of students, assign.
 * Re-assigning the same activity to the same child is idempotent and only
 * updates the difficulty, so stars never double count.
 */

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

export default function AssignPage() {
  const [staff, setStaff] = useState<StaffSession | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [library, setLibrary] = useState<ContentLibraryItem[]>([]);
  const [classId, setClassId] = useState("");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [rosterReady, setRosterReady] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [activityIds, setActivityIds] = useState<string[]>([]);
  const [wholeClass, setWholeClass] = useState(true);
  const { controls, matches } = useLibraryFilter(library);
  const [difficulty, setDifficulty] = useState<"EASY" | "NORMAL">("NORMAL");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const busy = Boolean(progress);

  useEffect(() => {
    const session = getStaffSession();
    if (!session) {
      window.location.replace("/teacher/login");
      return;
    }
    const packId = new URLSearchParams(window.location.search).get("pack");
    setActivityIds(packId ? [packId] : []);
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
    if (data.length === 1) setClassId(data[0].id);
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
      setRosterReady(true);
    })().catch(() => {
      if (!cancelled) setError("Could not load the class roster.");
    });
    return () => {
      cancelled = true;
    };
  }, [staff, classId]);

  const selected = library.filter((item) => activityIds.includes(item.id));
  const recipients = wholeClass ? students.map((student) => student.id) : selectedStudentIds;
  const currentClass = classes.find((item) => item.id === classId);

  function changeClass(id: string) {
    setClassId(id);
    setRosterReady(false);
    setStudents([]);
    setSelectedStudentIds([]);
    setMessage(null);
    setError(null);
  }

  async function assign() {
    if (busy || !staff || !currentClass || !rosterReady || !selected.length || !recipients.length) return;
    setError(null);
    setMessage(null);
    let sent = 0;
    let created = 0;
    let updated = 0;
    // Each pack is a separate transaction. Stop on failure and keep the rest selected.
    try {
      for (const activity of selected) {
        setProgress(`Assigning ${sent + 1} of ${selected.length}…`);
        const res = await fetch("/api/teacher/assignments", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${staff.token}`,
          },
          body: JSON.stringify({ activityId: activity.id, studentIds: recipients, difficulty }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(`“${activity.titleEn}” · ${data.error ?? "Could not assign this activity."} Remaining activities are still selected.`);
          break;
        }
        created += data.assignedCount;
        updated += data.updatedCount;
        sent++;
        setActivityIds((ids) => ids.filter((id) => id !== activity.id));
      }
      if (sent === selected.length) setSelectedStudentIds([]);
    } catch {
      setError("Connection lost. Retry the remaining selection when online.");
    } finally {
      if (sent) setMessage(`${currentClass.name} · ${sent} of ${selected.length} activities assigned · ${created} new, ${updated} updated.`);
      setProgress("");
    }
  }

  if (!staff) {
    return <StaffLoading />;
  }

  const classPicker = (
    <label className="flex min-w-0 max-w-full items-center gap-2 font-semibold">
      Class
      <select value={classId} disabled={busy} onChange={(event) => changeClass(event.target.value)}
        className="bp-field min-w-0">
        <option value="">Choose a class</option>
        {classes.map((klass) => (
          <option key={klass.id} value={klass.id}>{klass.name} ({klass.classCode})</option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold">Assign activities</h1>
        <p className="mt-1 text-soft">
          Children see new cards the next time their tablet is online.
        </p>
      </div>

      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4 bp-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Quick assign</h2>
          <Link href="/teacher/content" className="text-sm font-semibold text-lake hover:underline">
            Create your own
          </Link>
        </div>
        {controls}
        <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
          <span className="mr-auto" aria-live="polite">{selected.length} selected</span>
          <button type="button" className="text-lake hover:underline disabled:opacity-50"
            disabled={!matches.length || matches.every((item) => activityIds.includes(item.id))}
            onClick={() => setActivityIds([...new Set([...activityIds, ...matches.map((item) => item.id)])])}>
            Select all shown ({matches.length})
          </button>
          <button type="button" className="text-lake hover:underline disabled:opacity-50"
            disabled={!selected.length} onClick={() => setActivityIds([])}>Clear selection</button>
        </div>
        {matches.length === 0 ? (
          <p className="text-soft">No matching activities.</p>
        ) : (
          <div className="bp-choice-grid grid max-h-80 gap-3 overflow-y-auto p-1">
            {matches.map((item) => {
              const active = activityIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivityIds((ids) =>
                    active ? ids.filter((id) => id !== item.id) : [...ids, item.id],
                  )}
                  aria-pressed={active}
                  className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${
                    active
                      ? "border-lake bg-lake-wash"
                      : "border-line bg-white hover:border-lake"
                  }`}
                >
                  <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border ${active ? "bg-lake text-white" : "border-line"}`}>
                    {active && "✓"}
                  </span>
                  <ActivityPicture src={item.coverImageUrl} engineType={item.engineType} area={areaOf(item)} className="h-12 w-12 !rounded-xl" />
                  <span className="min-w-0">
                    <span className="block break-words font-bold text-ink">
                      {item.titleEn}
                    </span>
                    <span className="block text-sm text-soft">
                      {ENGINE_LABELS[item.engineType] ?? item.engineType}, {item.questionCount}{" "}
                      questions
                    </span>
                    <span className="mt-1.5 block">
                      <CategoryTag area={areaOf(item)} />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {selected.length > 0 && (
          <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto">
            {selected.map((item) => (
              <button key={item.id} type="button" aria-label={`Remove ${item.titleEn}`}
                className="rounded-xl bg-lake-wash px-3 py-2 text-sm font-semibold text-lake"
                onClick={() => setActivityIds((ids) => ids.filter((id) => id !== item.id))}>
                {item.titleEn} ×
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4">
          {classPicker}
          <label className="flex items-center gap-2 font-semibold">
            Difficulty
            <select className="bp-field" value={difficulty}
              onChange={(event) => setDifficulty(event.target.value as "EASY" | "NORMAL")}>
              <option value="NORMAL">Normal</option>
              <option value="EASY">Easy</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-3">
          {[true, false].map((all) => (
            <button key={String(all)} type="button" aria-pressed={wholeClass === all}
              className={`bp-btn ${wholeClass === all ? "bp-btn-primary" : ""}`}
              onClick={() => setWholeClass(all)}>
              {all ? "Whole class" : "Choose children"}
            </button>
          ))}
        </div>
        {!wholeClass && rosterReady && (
          <>
            <div className="flex gap-4 text-sm font-semibold text-lake">
              <button type="button" onClick={() => setSelectedStudentIds(students.map((student) => student.id))}>
                Select all children
              </button>
              <button type="button" onClick={() => setSelectedStudentIds([])}>Clear children</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {students.map((student) => {
                const checked = selectedStudentIds.includes(student.id);
                return (
                  <label
                    key={student.id}
                    className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-2 transition ${
                      checked
                        ? "border-lake bg-lake-wash"
                        : "border-line bg-white hover:border-lake"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setSelectedStudentIds((ids) =>
                        checked ? ids.filter((id) => id !== student.id) : [...ids, student.id],
                      )}
                      className="h-6 w-6 accent-lake"
                    />
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sun-wash text-2xl">
                      <AvatarPhoto avatar={student.avatar} photoUrl={student.photoUrl} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink">
                        {student.displayName}
                      </span>
                      <span className="block text-sm text-soft">
                        {student.bound ? "Tablet bound" : "No tablet yet"}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </>
        )}
        <p className="text-sm text-soft">Existing assignments will use the selected difficulty.</p>
        {error && (
          <p role="alert" className="bp-note bp-note-error">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="bp-note bp-note-ok">
            {message}
          </p>
        )}
        <button type="button" disabled={busy || !selected.length || !recipients.length || !rosterReady}
          onClick={assign} className="bp-btn bp-btn-primary min-h-14 whitespace-normal">
          {progress || (!currentClass ? "Choose a class first"
            : !rosterReady ? (error ? "Class unavailable" : "Loading class…")
            : !students.length ? "No children in this class"
            : !selected.length ? "Select activities"
            : !recipients.length ? "Choose children"
            : `Assign ${selected.length} ${selected.length === 1 ? "activity" : "activities"} to ${wholeClass ? "all in " + currentClass.name + " (" + recipients.length + ")" : recipients.length + (recipients.length === 1 ? " child" : " children")}`)}
        </button>
      </fieldset>
    </section>
  );
}
