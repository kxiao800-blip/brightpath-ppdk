import { prisma } from "@/lib/db";
import { starsFor } from "@/engines/scoring";
import { isUniqueViolation, type ServiceResult } from "@/lib/services/binding";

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
 * The Neon HTTP driver has no interactive transactions, so the write sequence
 * is find-then-create/update. A single student has at most one active device,
 * so these steps are not concurrently raced in practice.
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
  const binding = await prisma.deviceBinding.findFirst({
    where: { id: bindingId, studentId, status: "ACTIVE" },
  });
  if (!binding) {
    return { ok: false, status: 401, error: "This device is no longer bound" };
  }

  if (!input.resultId || !UUID_PATTERN.test(input.resultId)) {
    return invalid("resultId must be a UUID");
  }
  if (!input.assignmentId) return invalid("assignmentId is required");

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

  const syncedFrom = (input.syncedFrom ?? "ONLINE") as string;
  if (syncedFrom !== "ONLINE" && syncedFrom !== "OFFLINE_SYNC") {
    return invalid("syncedFrom must be ONLINE or OFFLINE_SYNC");
  }

  const resultId = input.resultId;
  const assignmentId = input.assignmentId;

  // Idempotency: the same UUID is the same completion, never a second row.
  const existing = await prisma.activityResult.findUnique({ where: { id: resultId } });
  if (existing) {
    if (existing.studentId !== studentId) {
      return { ok: false, status: 409, error: "Result id already used" };
    }
    return { ok: true, data: await summarize(existing.assignmentId, existing.id, true) };
  }

  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, studentId },
  });
  if (!assignment) {
    return { ok: false, status: 404, error: "Assignment not found" };
  }

  const stars = starsFor(correctCount as number, totalItems as number);

  let created;
  try {
    created = await prisma.activityResult.create({
      data: {
        id: resultId,
        assignmentId,
        studentId,
        activityRevision: activityRevision as number,
        correctCount: correctCount as number,
        totalItems: totalItems as number,
        durationMs: durationMs as number,
        completedAt,
        syncedFrom: syncedFrom as "ONLINE" | "OFFLINE_SYNC",
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      // Concurrent duplicate submission: the row exists, report it as such.
      return { ok: true, data: await summarize(assignmentId, resultId, true) };
    }
    throw error;
  }

  const best = await prisma.assignmentBest.findUnique({ where: { assignmentId } });
  if (!best) {
    await prisma.assignmentBest.create({
      data: {
        assignmentId,
        studentId,
        bestStars: stars,
        achievedAt: completedAt,
        resultId: created.id,
      },
    });
  } else if (stars > best.bestStars) {
    await prisma.assignmentBest.update({
      where: { assignmentId },
      data: { bestStars: stars, achievedAt: completedAt, resultId: created.id },
    });
  }

  return { ok: true, data: await summarize(assignmentId, created.id, false) };
}

/** Authoritative numbers for a stored result, read fresh in every response. */
async function summarize(
  assignmentId: string,
  resultId: string,
  duplicate: boolean,
): Promise<SubmitActivityResult> {
  const result = await prisma.activityResult.findUnique({ where: { id: resultId } });
  const best = await prisma.assignmentBest.findUnique({ where: { assignmentId } });
  const total = await prisma.assignmentBest.aggregate({
    where: { studentId: result?.studentId },
    _sum: { bestStars: true },
  });

  const stars = result ? starsFor(result.correctCount, result.totalItems) : 1;
  return {
    resultId,
    stars,
    bestStars: best?.bestStars ?? stars,
    totalStars: total._sum.bestStars ?? 0,
    duplicate,
  };
}
