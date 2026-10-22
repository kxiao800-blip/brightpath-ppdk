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
    })),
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
