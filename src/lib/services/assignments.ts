import { presetCover } from "@/lib/activity-covers";
import { repo, withTransaction } from "@/lib/repositories";
import type { ServiceResult } from "@/lib/services/binding";
import type { StaffActor } from "@/lib/services/class-access";
import type { EngineDifficulty } from "@/engines/types";
import type { LearningCategory } from "@/lib/entities";

/**
 * Teacher assignment flow (T8.1, PRD F7).
 *
 * A teacher picks one activity from the library (preset or teacher-created),
 * marks any number of students and a difficulty level. Assigning the same
 * activity to the same student twice is idempotent: the existing row is kept
 * and only the difficulty changes, so star totals (per assignment) never
 * double count.
 *
 * The whole class is assigned in one transaction, so a failure never leaves
 * half of it assigned. The (activityId, studentId) unique constraint is the
 * final backstop against concurrent double assignment.
 */

const MAX_STUDENTS_PER_ASSIGNMENT = 100;
const MAX_TITLE_LENGTH = 60;

export interface ContentLibraryItem {
  id: string;
  titleEn: string;
  titleMs: string | null;
  engineType: string;
  category: LearningCategory;
  source: string;
  revision: number;
  questionCount: number;
  coverImageUrl: string | null;
  assignedCount: number;
}

export interface AssignActivityResult {
  activityId: string;
  assignedCount: number;
  updatedCount: number;
  difficulty: EngineDifficulty;
  students: Array<{ studentId: string; assignmentId: string; created: boolean }>;
}

/** The library teachers choose from: everything not soft-deleted (T8.4). */
export async function listContentLibrary(): Promise<
  ServiceResult<ContentLibraryItem[]>
> {
  const activities = await repo.learningActivity.findMany({
    where: { deletedAt: null },
    orderBy: [{ source: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      titleEn: true,
      titleMs: true,
      engineType: true,
      category: true,
      source: true,
      revision: true,
      items: {
        orderBy: [{ groupId: "asc" }, { order: "asc" }],
        select: { kind: true, imageUrl: true },
      },
      assignments: { select: { id: true } },
    },
  });

  return {
    ok: true,
    data: activities.map((activity) => ({
      id: activity.id,
      titleEn: activity.titleEn.slice(0, MAX_TITLE_LENGTH),
      titleMs: activity.titleMs,
      engineType: activity.engineType,
      category: activity.category,
      source: activity.source,
      revision: activity.revision,
      questionCount: activity.items.filter((item) => item.kind === "PROMPT").length,
      coverImageUrl:
        (activity.source === "PRESET" ? presetCover(activity.titleEn) : null) ??
        activity.items.find((item) => item.kind === "PROMPT" && item.imageUrl)
          ?.imageUrl ?? null,
      assignedCount: activity.assignments.length,
    })),
  };
}

/**
 * Assign one activity to many students (T8.1 acceptance: the card appears on
 * the child's device as soon as it goes online; offline devices see it after
 * their next sync).
 */
export async function assignActivity(
  input: {
    activityId?: string;
    studentIds?: string[];
    difficulty?: string;
  },
  actor: StaffActor,
): Promise<ServiceResult<AssignActivityResult>> {
  const activityId = input.activityId?.trim();
  if (!activityId) {
    return { ok: false, status: 400, error: "activityId is required" };
  }

  const difficulty = input.difficulty === "EASY" ? "EASY" : input.difficulty === "NORMAL" ? "NORMAL" : null;
  if (!difficulty) {
    return { ok: false, status: 400, error: "difficulty must be EASY or NORMAL" };
  }

  const studentIds = [...new Set((input.studentIds ?? []).map((id) => id?.trim()).filter(Boolean))];
  if (studentIds.length === 0) {
    return { ok: false, status: 400, error: "Select at least one student" };
  }
  if (studentIds.length > MAX_STUDENTS_PER_ASSIGNMENT) {
    return {
      ok: false,
      status: 400,
      error: `At most ${MAX_STUDENTS_PER_ASSIGNMENT} students per assignment`,
    };
  }

  const activity = await repo.learningActivity.findFirst({
    where: { id: activityId, deletedAt: null },
    select: { id: true },
  });
  if (!activity) {
    return { ok: false, status: 404, error: "Activity not found" };
  }

  const students = await repo.student.findMany({
    where: { id: { in: studentIds }, deletedAt: null },
    select: { id: true, class: { select: { teacherId: true } } },
  });
  if (students.length !== studentIds.length) {
    return { ok: false, status: 404, error: "One or more students were not found" };
  }
  if (
    actor.role !== "admin" &&
    students.some((student) => student.class.teacherId !== actor.userId)
  ) {
    return { ok: false, status: 403, error: "One or more students are not in your classes" };
  }

  const rows = await withTransaction(async () => {
    const written: AssignActivityResult["students"] = [];
    for (const studentId of studentIds) {
      const existing = await repo.assignment.findFirst({
        where: { activityId, studentId },
        select: { id: true },
      });
      if (existing) {
        await repo.assignment.update({ where: { id: existing.id }, data: { difficulty } });
        written.push({ studentId, assignmentId: existing.id, created: false });
      } else {
        const created = await repo.assignment.create({
          data: { activityId, studentId, difficulty, assignedById: actor.userId },
          select: { id: true },
        });
        written.push({ studentId, assignmentId: created.id, created: true });
      }
    }
    return written;
  });

  return {
    ok: true,
    data: {
      activityId,
      difficulty,
      assignedCount: rows.filter((row) => row.created).length,
      updatedCount: rows.filter((row) => !row.created).length,
      students: rows,
    },
  };
}
