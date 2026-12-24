import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { signStudentSession } from "@/lib/jwt";
import { loginStaff } from "@/lib/services/auth";
import { sha256Hex } from "@/lib/api-helpers";
import { POST as submitResult } from "@/app/api/student/results/route";

/**
 * Result submission (PRD F5/§9.1): append-only, idempotent by client UUID,
 * stars computed server-side, best-per-assignment accumulation, and an
 * unbound device can no longer upload (F9). Temp rows are removed in afterAll.
 */

const staffAccount = { email: "farah@brightpath.test", password: "Test1234!" };

let classId = "";
let studentId = "";
let bindingId = "";
let assignmentId = "";
let activityId = "";
let studentToken = "";

function submit(body: Record<string, unknown>, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  return submitResult(
    new Request("http://localhost/api/student/results", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

function payload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    resultId: randomUUID(),
    assignmentId,
    activityRevision: 1,
    correctCount: 4,
    totalItems: 4,
    durationMs: 42000,
    completedAt: new Date().toISOString(),
    ...overrides,
  };
}

beforeAll(async () => {
  const activity = await repo.learningActivity.findFirst({
    where: { engineType: "PAIRING", deletedAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (!activity) throw new Error("Seed data missing: run npm run db:seed first");
  activityId = activity.id;

  const klass = await repo.learningClass.create({
    data: {
      name: "Result Route Test Class",
      classCode: `RTC${Date.now().toString(36).slice(-3).toUpperCase()}`,
    },
  });
  classId = klass.id;

  const student = await repo.student.create({
    data: { displayName: "Result Route Test", avatar: "fox", classId },
  });
  studentId = student.id;

  const binding = await repo.deviceBinding.create({
    data: { studentId, tokenHash: sha256Hex(`results-device-${studentId}`) },
  });
  bindingId = binding.id;

  const assignment = await repo.assignment.create({
    data: { activityId, studentId, difficulty: "NORMAL" },
  });
  assignmentId = assignment.id;

  studentToken = await signStudentSession({ studentId, bindingId });
});

afterAll(async () => {
  if (studentId) {
    await repo.activityAttempt.deleteMany({ where: { studentId } });
    await repo.studentReward.deleteMany({ where: { studentId } });
  }
  if (assignmentId) await repo.assignment.deleteMany({ where: { id: assignmentId } });
  if (bindingId) await repo.deviceBinding.deleteMany({ where: { id: bindingId } });
  if (studentId) await repo.student.deleteMany({ where: { id: studentId } });
  if (classId) await repo.learningClass.deleteMany({ where: { id: classId } });
  await closeDatabase();
});

describe("POST /api/student/results", () => {
  it("rejects a missing token with 401", async () => {
    const res = await submit(payload(), null);
    expect(res.status).toBe(401);
  });

  it("rejects a staff token with 403", async () => {
    const login = await loginStaff(staffAccount.email, staffAccount.password);
    if (!login.ok) throw new Error(login.error);
    const res = await submit(payload(), login.data.token);
    expect(res.status).toBe(403);
  });

  it("rejects a malformed UUID with 400", async () => {
    const res = await submit(payload({ resultId: "not-a-uuid" }), studentToken);
    expect(res.status).toBe(400);
  });

  it("rejects impossible counts with 400", async () => {
    const res = await submit(payload({ correctCount: 5, totalItems: 4 }), studentToken);
    expect(res.status).toBe(400);
  });

  it("stores a completion and returns server-computed stars", async () => {
    const body = payload();
    const res = await submit(body, studentToken);
    expect(res.status).toBe(200);
    const saved = (await res.json()) as {
      resultId: string;
      stars: number;
      bestStars: number;
      totalStars: number;
      duplicate: boolean;
    };
    expect(saved).toEqual({
      resultId: body.resultId,
      stars: 3,
      bestStars: 3,
      totalStars: 3,
      duplicate: false,
    });

    const rows = await repo.activityAttempt.findMany({ where: { assignmentId } });
    expect(rows).toHaveLength(1);
    expect(rows[0].syncedFrom).toBe("ONLINE");
    expect(rows[0].activityRevision).toBe(1);

    const best = await repo.studentReward.findUnique({ where: { assignmentId } });
    expect(best?.bestStars).toBe(3);
  });

  it("is idempotent: the same UUID never creates a second row", async () => {
    const rowsBefore = await repo.activityAttempt.count({ where: { assignmentId } });
    const existing = await repo.activityAttempt.findFirst({ where: { assignmentId } });
    if (!existing) throw new Error("missing result row");

    const res = await submit(
      payload({
        resultId: existing.id,
        correctCount: existing.correctCount,
        totalItems: existing.totalItems,
      }),
      studentToken,
    );
    expect(res.status).toBe(200);
    const saved = (await res.json()) as { duplicate: boolean; bestStars: number };
    expect(saved.duplicate).toBe(true);
    expect(saved.bestStars).toBe(3);
    expect(await repo.activityAttempt.count({ where: { assignmentId } })).toBe(rowsBefore);
  });

  it("keeps append-only history and never lowers the best stars", async () => {
    const weak = payload({ correctCount: 1, totalItems: 4 });
    const first = await submit(weak, studentToken);
    expect(first.status).toBe(200);
    expect(((await first.json()) as { stars: number }).stars).toBe(1);

    const stronger = payload({ correctCount: 2, totalItems: 4 });
    const second = await submit(stronger, studentToken);
    expect(second.status).toBe(200);
    const saved = (await second.json()) as { stars: number; bestStars: number; totalStars: number };
    expect(saved.stars).toBe(2);
    expect(saved.bestStars).toBe(3); // the earlier 4/4 run stays the best
    expect(saved.totalStars).toBe(3);

    expect(await repo.activityAttempt.count({ where: { assignmentId } })).toBe(3);
    const bests = await repo.studentReward.count({ where: { assignmentId } });
    expect(bests).toBe(1);
  });

  it("labels offline backfill and still enforces the best-star rule", async () => {
    const body = payload({ syncedFrom: "OFFLINE_SYNC" });
    const res = await submit(body, studentToken);
    expect(res.status).toBe(200);
    const saved = (await res.json()) as { bestStars: number; totalStars: number };
    expect(saved.bestStars).toBe(3);
    expect(saved.totalStars).toBe(3);

    const row = await repo.activityAttempt.findUnique({
      where: { id: body.resultId as string },
    });
    expect(row?.syncedFrom).toBe("OFFLINE_SYNC");
    expect(row?.activityRevision).toBe(1);
  });

  it("rejects an unknown sync source with 400", async () => {
    const before = await repo.activityAttempt.count({ where: { assignmentId } });
    const res = await submit(payload({ syncedFrom: "CLOUD" }), studentToken);
    expect(res.status).toBe(400);
    expect(await repo.activityAttempt.count({ where: { assignmentId } })).toBe(before);
  });

  it("saves concurrent first runs and counts a repeated UUID only once", async () => {
    const other = await repo.learningActivity.findFirst({
      where: { id: { not: activityId }, deletedAt: null },
    });
    if (!other) throw new Error("A second seeded activity is required");
    const assignment = await repo.assignment.create({
      data: { activityId: other.id, studentId, difficulty: "NORMAL" },
    });
    const where = { assignmentId: assignment.id };
    try {
      const weak = payload({ ...where, correctCount: 1 });
      const strong = payload({ ...where, correctCount: 4 });
      const responses = await Promise.all(
        [weak, strong, strong].map((body) => submit(body, studentToken)),
      );
      expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
      const results = await Promise.all(responses.map((response) => response.json()));
      expect(results.filter((result) => result.duplicate)).toHaveLength(1);
      expect(await repo.activityAttempt.count({ where })).toBe(2);
      expect(await repo.studentReward.findUnique({ where })).toMatchObject({
        bestStars: 3,
        resultId: strong.resultId,
      });
    } finally {
      await repo.studentReward.deleteMany({ where });
      await repo.activityAttempt.deleteMany({ where });
      await repo.assignment.deleteMany({ where: { id: assignment.id } });
    }
  });

  it("rejects uploads once the device is unbound (F9)", async () => {
    const before = await repo.activityAttempt.count({ where: { assignmentId } });
    await repo.deviceBinding.update({
      where: { id: bindingId },
      data: { status: "UNBOUND", unboundAt: new Date() },
    });
    const res = await submit(payload(), studentToken);
    expect(res.status).toBe(401);
    expect(await repo.activityAttempt.count({ where: { assignmentId } })).toBe(before);
  });
});
