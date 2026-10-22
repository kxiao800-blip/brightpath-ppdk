import { prisma } from "@/lib/db";
import type { ServiceResult } from "@/lib/services/binding";
import type {
  RawActivityItem,
  StudentActivityContent,
  StudentActivitySummary,
} from "@/engines/content";
import type { EngineDifficulty } from "@/engines/types";

/**
 * Student-facing activity reads (T4.3, PRD F4/F7).
 *
 * Only assignments of the signed-in student are visible, and soft-deleted
 * activities disappear from the queue while their history stays intact
 * (baseline fix #2). Content is returned with revision + difficulty so the
 * player renders exactly the version the teacher assigned.
 */

export async function listStudentActivities(
  studentId: string,
): Promise<ServiceResult<StudentActivitySummary[]>> {
  const assignments = await prisma.assignment.findMany({
    where: { studentId, activity: { deletedAt: null } },
    include: {
      best: { select: { bestStars: true } },
      activity: {
        select: {
          id: true,
          titleEn: true,
          titleMs: true,
          engineType: true,
          revision: true,
          items: {
            where: { kind: "PROMPT" },
            orderBy: { order: "asc" },
            take: 1,
            select: { imageUrl: true },
          },
        },
      },
    },
    orderBy: { assignedAt: "desc" },
  });

  return {
    ok: true,
    data: assignments.map((assignment) => ({
      assignmentId: assignment.id,
      activityId: assignment.activity.id,
      titleEn: assignment.activity.titleEn,
      titleMs: assignment.activity.titleMs,
      engineType: assignment.activity.engineType,
      revision: assignment.activity.revision,
      difficulty: assignment.difficulty as EngineDifficulty,
      coverImageUrl: assignment.activity.items[0]?.imageUrl ?? null,
      bestStars: assignment.best?.bestStars ?? 0,
    })),
  };
}

export interface StudentProgressItem {
  assignmentId: string;
  activityId: string;
  titleEn: string;
  titleMs: string | null;
  engineType: string;
  coverImageUrl: string | null;
  bestStars: number;
  completed: boolean;
}

export interface StudentProgress {
  /** Authoritative total: sum of best stars per assignment (PRD §9.1). */
  totalStars: number;
  completedCount: number;
  totalActivities: number;
  items: StudentProgressItem[];
}

/**
 * "My stars" (T5.4, PRD F6): star total plus one badge per assigned activity.
 * No score percentages are exposed — children see progress, not numbers.
 */
export async function getStudentProgress(
  studentId: string,
): Promise<ServiceResult<StudentProgress>> {
  const assignments = await prisma.assignment.findMany({
    where: { studentId, activity: { deletedAt: null } },
    include: {
      best: { select: { bestStars: true } },
      activity: {
        select: {
          id: true,
          titleEn: true,
          titleMs: true,
          engineType: true,
          items: {
            where: { kind: "PROMPT" },
            orderBy: { order: "asc" },
            take: 1,
            select: { imageUrl: true },
          },
        },
      },
    },
    orderBy: { assignedAt: "desc" },
  });

  const items = assignments.map((assignment) => ({
    assignmentId: assignment.id,
    activityId: assignment.activity.id,
    titleEn: assignment.activity.titleEn,
    titleMs: assignment.activity.titleMs,
    engineType: assignment.activity.engineType,
    coverImageUrl: assignment.activity.items[0]?.imageUrl ?? null,
    bestStars: assignment.best?.bestStars ?? 0,
    completed: (assignment.best?.bestStars ?? 0) > 0,
  }));

  return {
    ok: true,
    data: {
      totalStars: items.reduce((sum, item) => sum + item.bestStars, 0),
      completedCount: items.filter((item) => item.completed).length,
      totalActivities: items.length,
      items,
    },
  };
}

export async function getStudentActivity(
  studentId: string,
  assignmentId: string,
): Promise<ServiceResult<StudentActivityContent>> {
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, studentId, activity: { deletedAt: null } },
    include: {
      activity: {
        include: {
          items: { orderBy: [{ groupId: "asc" }, { order: "asc" }] },
        },
      },
    },
  });

  if (!assignment) {
    return { ok: false, status: 404, error: "Activity not found" };
  }

  return {
    ok: true,
    data: {
      assignmentId: assignment.id,
      activityId: assignment.activity.id,
      titleEn: assignment.activity.titleEn,
      titleMs: assignment.activity.titleMs,
      engineType: assignment.activity.engineType,
      revision: assignment.activity.revision,
      difficulty: assignment.difficulty as EngineDifficulty,
      items: assignment.activity.items.map(
        (item): RawActivityItem => ({
          id: item.id,
          kind: item.kind,
          groupId: item.groupId,
          order: item.order,
          promptEn: item.promptEn,
          promptMs: item.promptMs,
          imageUrl: item.imageUrl,
          audioUrl: item.audioUrl,
          answerValue: item.answerValue,
          isCorrect: item.isCorrect,
        }),
      ),
    },
  };
}
