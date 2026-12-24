import { isUniqueViolation, lockActiveBinding, repo, totalStarsFor, withTransaction } from "@/lib/repositories";
import { starsFor } from "@/engines/scoring";
import type { ServiceResult } from "@/lib/services/binding";

/**
 * Result submission (PRD F5 / §9.1, T7.4 core slice).
 *
 * Rules encoded here:
 *  - append-only: every completion is a new row keyed by the client UUID;
 *    resubmitting the same UUID never creates a second row (idempotent)
 *  - stars are computed server-side from correctCount/totalItems, never
 *    trusted from the client
 *  - accumulated stars = sum of AssignmentBest.bestStars per assignment, so
 *    replays can raise but never inflate the total (anti-abuse)
 *  - the binding must still be ACTIVE: an unbound device cannot upload
 *    (PRD F9, baseline fix #1)
 *
 * The attempt and the reward it earns are written in one transaction: a child
 * never has a finished run without its stars.
 */

export interface SubmitActivityResultInput {
  resultId?: string;
  assignmentId?: string;
  activityRevision?: number;
  correctCount?: number;
  totalItems?: number;
  durationMs?: number;
  completedAt?: string;
  /**
   * OFFLINE_SYNC marks a run that was completed without a network and
   * uploaded later by the sync client (PRD F8 "offline backfill").
   * It never changes scoring; it only labels the report entry.
   */
  syncedFrom?: "ONLINE" | "OFFLINE_SYNC";
}

export interface SubmitActivityResult {
  resultId: string;
  stars: 1 | 2 | 3;
  bestStars: number;
  totalStars: number;
  duplicate: boolean;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_ITEMS = 50;
const MAX_DURATION_MS = 60 * 60 * 1000;

function invalid(message: string): ServiceResult<SubmitActivityResult> {
  return { ok: false, status: 400, error: message };
}

export async function submitActivityResult(
  studentId: string,
  bindingId: string,
  input: SubmitActivityResultInput,
): Promise<ServiceResult<SubmitActivityResult>> {
  if (typeof input.resultId !== "string" || !UUID_PATTERN.test(input.resultId)) {
    return invalid("resultId must be a UUID");
  }
  if (typeof input.assignmentId !== "string" || !input.assignmentId) {
    return invalid("assignmentId is required");
  }

  const { activityRevision, correctCount, totalItems, durationMs } = input;
  if (!Number.isInteger(activityRevision) || (activityRevision as number) < 1) {
    return invalid("activityRevision must be a positive integer");
  }
  if (!Number.isInteger(totalItems) || (totalItems as number) < 1 || (totalItems as number) > MAX_ITEMS) {
    return invalid(`totalItems must be between 1 and ${MAX_ITEMS}`);
  }
  if (
    !Number.isInteger(correctCount) ||
    (correctCount as number) < 0 ||
    (correctCount as number) > (totalItems as number)
  ) {
    return invalid("correctCount must be between 0 and totalItems");
  }
  if (
    !Number.isInteger(durationMs) ||
    (durationMs as number) < 0 ||
    (durationMs as number) > MAX_DURATION_MS
  ) {
    return invalid("durationMs is out of range");
  }
  const completedAt = new Date(input.completedAt ?? "");
  if (Number.isNaN(completedAt.getTime())) return invalid("completedAt must be a date");
  if (completedAt.getTime() > Date.now() + 5 * 60 * 1000) {
    return invalid("completedAt cannot be in the future");
  }

  const syncedFrom = input.syncedFrom ?? "ONLINE";
  if (syncedFrom !== "ONLINE" && syncedFrom !== "OFFLINE_SYNC") {
    return invalid("syncedFrom must be ONLINE or OFFLINE_SYNC");
  }

  const resultId = input.resultId;
  const assignmentId = input.assignmentId;

  const stars = starsFor(correctCount as number, totalItems as number);

  try {
    return await withTransaction<ServiceResult<SubmitActivityResult>>(async () => {
      // Every child has one active binding. Lock it before checking the best
      // so two tabs cannot both create a first reward or lower a newer best.
      if (!(await lockActiveBinding(studentId, bindingId))) {
        return { ok: false, status: 401, error: "This device is no longer bound" };
      }
      const assignment = await repo.assignment.findFirst({
        where: { id: assignmentId, studentId },
      });
      if (!assignment) {
        return { ok: false, status: 404, error: "Assignment not found" };
      }
      await repo.activityAttempt.create({
        data: {
          id: resultId,
          assignmentId,
          studentId,
          activityRevision: activityRevision as number,
          correctCount: correctCount as number,
          totalItems: totalItems as number,
          durationMs: durationMs as number,
          completedAt,
          syncedFrom,
        },
      });
      const best = await repo.studentReward.findUnique({ where: { assignmentId } });
      if (!best) {
        await repo.studentReward.create({
          data: { assignmentId, studentId, bestStars: stars, achievedAt: completedAt, resultId },
        });
      } else if (stars > best.bestStars) {
        await repo.studentReward.update({
          where: { assignmentId },
          data: { bestStars: stars, achievedAt: completedAt, resultId },
        });
      }
      const totalStars = await totalStarsFor(studentId);
      return {
        ok: true,
        data: {
          resultId,
          stars,
          bestStars: Math.max(best?.bestStars ?? 0, stars),
          totalStars,
          duplicate: false,
        },
      };
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A different constraint failure is not proof of a successful upload.
    const existing = await repo.activityAttempt.findUnique({ where: { id: resultId } });
    if (!existing) throw error;
    if (existing.studentId !== studentId || existing.assignmentId !== assignmentId) {
      return { ok: false, status: 409, error: "Result id already used" };
    }
    const best = await repo.studentReward.findUniqueOrThrow({ where: { assignmentId } });
    const totalStars = await totalStarsFor(studentId);
    return {
      ok: true,
      data: {
        resultId,
        stars: starsFor(existing.correctCount, existing.totalItems),
        bestStars: best.bestStars,
        totalStars,
        duplicate: true,
      },
    };
  }
}
