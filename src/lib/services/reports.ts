import { prisma } from "@/lib/db";
import { starsFor } from "@/engines/scoring";
import type { ServiceResult } from "@/lib/services/binding";
import {
  canAccessClass,
  canAccessStudent,
  type StaffActor,
} from "@/lib/services/class-access";

/**
 * Teacher reporting (T8.2 / T8.5, PRD F8).
 *
 * Three-layer colour coding, computed from the authoritative numbers:
 *  - green  : >= 80% of assigned activities have a best star (mastered/played)
 *  - yellow : 60-79%
 *  - red    : < 60% OR no activity for 14 days (needs attention)
 *  - none   : nothing assigned yet (neutral, never shown as red)
 *
 * Reports deliberately expose NO "unsynced items" count: a teacher's device
 * view cannot know what is still queued on a child's tablet, and showing it
 * would mislead. Offline runs appear once the tablet syncs.
 *
 * History rows are keyed by the revision the child actually answered
 * (activityRevision), so editing or deleting content never rewrites the past.
 */

export const ACTIVITY_INACTIVE_DAYS = 14;

export type AttentionLevel = "green" | "yellow" | "red" | "none";

export interface StudentReportRow {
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
  level: AttentionLevel;
}

export interface ClassReport {
  classId: string;
  className: string;
  classCode: string;
  summary: { green: number; yellow: number; red: number; none: number };
  students: StudentReportRow[];
}

export interface StudentReportActivity {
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

export interface StudentReportHistoryEntry {
  resultId: string;
  assignmentId: string;
  activityTitle: string;
  /** The content version the child actually answered (baseline fix #2). */
  activityRevision: number;
  stars: number;
  correctCount: number;
  totalItems: number;
  durationMs: number;
  completedAt: string;
  syncedFrom: "ONLINE" | "OFFLINE_SYNC";
}

export interface StudentReport {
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
    level: AttentionLevel;
  };
  activities: StudentReportActivity[];
  history: StudentReportHistoryEntry[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Pure classification used by the UI, the API and the unit tests: the
 * thresholds must live in exactly one place.
 */
export function attentionLevel(input: {
  assignedCount: number;
  progressPercent: number;
  daysInactive: number | null;
}): AttentionLevel {
  if (input.assignedCount === 0) return "none";
  if (
    input.daysInactive === null ||
    input.daysInactive >= ACTIVITY_INACTIVE_DAYS ||
    input.progressPercent < 60
  ) {
    return "red";
  }
  return input.progressPercent >= 80 ? "green" : "yellow";
}

export function daysSince(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.floor((now - time) / DAY_MS));
}

function laterIso(a: Date | null, b: Date | null): string | null {
  if (!a) return b ? b.toISOString() : null;
  if (!b) return a.toISOString();
  return (a.getTime() >= b.getTime() ? a : b).toISOString();
}

function percent(completed: number, assigned: number): number {
  if (assigned === 0) return 0;
  return Math.round((completed / assigned) * 100);
}

/** Class overview for the report landing page (10-second triage, T8.2). */
export async function getClassReport(
  actor: StaffActor,
  classId: string | undefined,
): Promise<ServiceResult<ClassReport>> {
  const id = classId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "classId is required" };
  }
  if (!(await canAccessClass(actor, id))) {
    return { ok: false, status: 403, error: "This class is not assigned to you" };
  }

  const klass = await prisma.class.findUnique({
    where: { id },
    select: { id: true, name: true, classCode: true },
  });
  if (!klass) {
    return { ok: false, status: 404, error: "Class not found" };
  }

  const students = await prisma.student.findMany({
    where: { classId: klass.id, deletedAt: null },
    orderBy: { displayName: "asc" },
    select: { id: true, displayName: true, avatar: true, photoUrl: true },
  });
  const studentIds = students.map((student) => student.id);

  if (studentIds.length === 0) {
    return {
      ok: true,
      data: {
        classId: klass.id,
        className: klass.name,
        classCode: klass.classCode,
        summary: { green: 0, yellow: 0, red: 0, none: 0 },
        students: [],
      },
    };
  }

  const [assignments, results, bindings] = await Promise.all([
    prisma.assignment.findMany({
      where: { studentId: { in: studentIds } },
      select: {
        studentId: true,
        best: { select: { bestStars: true } },
      },
    }),
    prisma.activityResult.findMany({
      where: { studentId: { in: studentIds } },
      orderBy: { completedAt: "desc" },
      select: { studentId: true, completedAt: true },
    }),
    prisma.deviceBinding.findMany({
      where: { studentId: { in: studentIds }, status: "ACTIVE" },
      select: { studentId: true, lastSeenAt: true },
    }),
  ]);

  const assignedByStudent = new Map<string, number>();
  const completedByStudent = new Map<string, number>();
  const starsByStudent = new Map<string, number>();
  for (const assignment of assignments) {
    assignedByStudent.set(
      assignment.studentId,
      (assignedByStudent.get(assignment.studentId) ?? 0) + 1,
    );
    const bestStars = assignment.best?.bestStars ?? 0;
    starsByStudent.set(
      assignment.studentId,
      (starsByStudent.get(assignment.studentId) ?? 0) + bestStars,
    );
    if (bestStars > 0) {
      completedByStudent.set(
        assignment.studentId,
        (completedByStudent.get(assignment.studentId) ?? 0) + 1,
      );
    }
  }

  const lastResultByStudent = new Map<string, Date>();
  for (const result of results) {
    if (!lastResultByStudent.has(result.studentId)) {
      lastResultByStudent.set(result.studentId, result.completedAt);
    }
  }
  const lastSeenByStudent = new Map<string, Date | null>();
  for (const binding of bindings) {
    lastSeenByStudent.set(binding.studentId, binding.lastSeenAt);
  }

  const now = Date.now();
  const summary = { green: 0, yellow: 0, red: 0, none: 0 };
  const rows: StudentReportRow[] = students.map((student) => {
    const assignedCount = assignedByStudent.get(student.id) ?? 0;
    const completedCount = completedByStudent.get(student.id) ?? 0;
    const progressPercent = percent(completedCount, assignedCount);
    const lastActiveAt = laterIso(
      lastResultByStudent.get(student.id) ?? null,
      lastSeenByStudent.get(student.id) ?? null,
    );
    const daysInactive = daysSince(lastActiveAt, now);
    const level = attentionLevel({ assignedCount, progressPercent, daysInactive });
    summary[level] += 1;

    return {
      id: student.id,
      displayName: student.displayName,
      avatar: student.avatar,
      photoUrl: student.photoUrl,
      bound: lastSeenByStudent.has(student.id),
      assignedCount,
      completedCount,
      progressPercent,
      totalStars: starsByStudent.get(student.id) ?? 0,
      lastActiveAt,
      daysInactive,
      level,
    };
  });

  return {
    ok: true,
    data: {
      classId: klass.id,
      className: klass.name,
      classCode: klass.classCode,
      summary,
      students: rows,
    },
  };
}

/**
 * One student's detail (T8.5): current assignments plus append-only history
 * labelled with the answered revision and its offline/online origin.
 */
export async function getStudentReport(
  actor: StaffActor,
  studentId: string | undefined,
): Promise<ServiceResult<StudentReport>> {
  const id = studentId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "studentId is required" };
  }
  if (!(await canAccessStudent(actor, id))) {
    return { ok: false, status: 403, error: "This student is not in your class" };
  }

  const student = await prisma.student.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      displayName: true,
      avatar: true,
      photoUrl: true,
      classId: true,
      class: { select: { name: true } },
    },
  });
  if (!student) {
    return { ok: false, status: 404, error: "Student not found" };
  }

  const [assignments, results, binding] = await Promise.all([
    prisma.assignment.findMany({
      where: { studentId: student.id },
      orderBy: { assignedAt: "desc" },
      select: {
        id: true,
        difficulty: true,
        best: { select: { bestStars: true, achievedAt: true } },
        activity: {
          select: {
            id: true,
            titleEn: true,
            titleMs: true,
            engineType: true,
            revision: true,
            deletedAt: true,
          },
        },
      },
    }),
    prisma.activityResult.findMany({
      where: { studentId: student.id },
      orderBy: { completedAt: "desc" },
      take: 200,
      select: {
        id: true,
        assignmentId: true,
        activityRevision: true,
        correctCount: true,
        totalItems: true,
        durationMs: true,
        completedAt: true,
        syncedFrom: true,
        assignment: {
          select: { activity: { select: { titleEn: true } } },
        },
      },
    }),
    prisma.deviceBinding.findFirst({
      where: { studentId: student.id, status: "ACTIVE" },
      select: { id: true, lastSeenAt: true },
    }),
  ]);

  const attemptsByAssignment = new Map<string, number>();
  const lastResultByAssignment = new Map<string, Date>();
  for (const result of results) {
    attemptsByAssignment.set(
      result.assignmentId,
      (attemptsByAssignment.get(result.assignmentId) ?? 0) + 1,
    );
    if (!lastResultByAssignment.has(result.assignmentId)) {
      lastResultByAssignment.set(result.assignmentId, result.completedAt);
    }
  }

  const assignedCount = assignments.length;
  const completedCount = assignments.filter(
    (assignment) => (assignment.best?.bestStars ?? 0) > 0,
  ).length;
  const totalStars = assignments.reduce(
    (sum, assignment) => sum + (assignment.best?.bestStars ?? 0),
    0,
  );
  const progressPercent = percent(completedCount, assignedCount);

  const lastActiveAt = laterIso(
    results[0]?.completedAt ?? null,
    binding?.lastSeenAt ?? null,
  );
  const days = daysSince(lastActiveAt);
  const level = attentionLevel({
    assignedCount,
    progressPercent,
    daysInactive: days,
  });

  return {
    ok: true,
    data: {
      student: {
        id: student.id,
        displayName: student.displayName,
        avatar: student.avatar,
        photoUrl: student.photoUrl,
        className: student.class.name,
        classId: student.classId,
        bound: binding !== null,
      },
      totals: {
        assignedCount,
        completedCount,
        progressPercent,
        totalStars,
        lastActiveAt,
        daysInactive: days,
        level,
      },
      activities: assignments.map((assignment) => ({
        assignmentId: assignment.id,
        activityId: assignment.activity.id,
        titleEn: assignment.activity.titleEn,
        titleMs: assignment.activity.titleMs,
        engineType: assignment.activity.engineType,
        difficulty: assignment.difficulty,
        currentRevision: assignment.activity.revision,
        activityDeleted: assignment.activity.deletedAt !== null,
        bestStars: assignment.best?.bestStars ?? 0,
        completed: (assignment.best?.bestStars ?? 0) > 0,
        attempts: attemptsByAssignment.get(assignment.id) ?? 0,
        lastCompletedAt:
          lastResultByAssignment.get(assignment.id)?.toISOString() ?? null,
      })),
      history: results.map((result) => ({
        resultId: result.id,
        assignmentId: result.assignmentId,
        activityTitle: result.assignment.activity.titleEn,
        activityRevision: result.activityRevision,
        stars: starsFor(result.correctCount, result.totalItems),
        correctCount: result.correctCount,
        totalItems: result.totalItems,
        durationMs: result.durationMs,
        completedAt: result.completedAt.toISOString(),
        syncedFrom: result.syncedFrom,
      })),
    },
  };
}
