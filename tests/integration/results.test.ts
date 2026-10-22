import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { prisma } from "@/lib/db";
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
  const activity = await prisma.activity.findFirst({
    where: { engineType: "PAIRING", deletedAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (!activity) throw new Error("Seed data missing: run npm run db:seed first");
  activityId = activity.id;

  const klass = await prisma.class.create({
    data: {
      name: "Result Route Test Class",
      classCode: `RTC${Date.now().toString(36).slice(-3).toUpperCase()}`,
    },
  });
  classId = klass.id;

  const student = await prisma.student.create({
    data: { displayName: "Result Route Test", avatar: "fox", classId },
  });
  studentId = student.id;

  const binding = await prisma.deviceBinding.create({
    data: { studentId, tokenHash: sha256Hex(`results-device-${studentId}`) },
  });
  bindingId = binding.id;

  const assignment = await prisma.assignment.create({
    data: { activityId, studentId, difficulty: "NORMAL" },
  });
  assignmentId = assignment.id;

  studentToken = await signStudentSession({ studentId, bindingId });
});

afterAll(async () => {
  if (studentId) {
    await prisma.activityResult.deleteMany({ where: { studentId } });
    await prisma.assignmentBest.deleteMany({ where: { studentId } });
  }
  if (assignmentId) await prisma.assignment.deleteMany({ where: { id: assignmentId } });
  if (bindingId) await prisma.deviceBinding.deleteMany({ where: { id: bindingId } });
  if (studentId) await prisma.student.deleteMany({ where: { id: studentId } });
  if (classId) await prisma.class.deleteMany({ where: { id: classId } });
  await prisma.$disconnect();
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

    const rows = await prisma.activityResult.findMany({ where: { assignmentId } });
    expect(rows).toHaveLength(1);
    expect(rows[0].syncedFrom).toBe("ONLINE");
    expect(rows[0].activityRevision).toBe(1);

    const best = await prisma.assignmentBest.findUnique({ where: { assignmentId } });
    expect(best?.bestStars).toBe(3);
  });

  it("is idempotent: the same UUID never creates a second row", async () => {
    const rowsBefore = await prisma.activityResult.count({ where: { assignmentId } });
    const existing = await prisma.activityResult.findFirst({ where: { assignmentId } });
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
    expect(await prisma.activityResult.count({ where: { assignmentId } })).toBe(rowsBefore);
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

    expect(await prisma.activityResult.count({ where: { assignmentId } })).toBe(3);
    const bests = await prisma.assignmentBest.count({ where: { assignmentId } });
    expect(bests).toBe(1);
  });

  it("labels offline backfill and still enforces the best-star rule", async () => {
    const body = payload({ syncedFrom: "OFFLINE_SYNC" });
    const res = await submit(body, studentToken);
    expect(res.status).toBe(200);
    const saved = (await res.json()) as { bestStars: number; totalStars: number };
    expect(saved.bestStars).toBe(3);
    expect(saved.totalStars).toBe(3);

    const row = await prisma.activityResult.findUnique({
      where: { id: body.resultId as string },
    });
    expect(row?.syncedFrom).toBe("OFFLINE_SYNC");
    expect(row?.activityRevision).toBe(1);
  });

  it("rejects an unknown sync source with 400", async () => {
    const before = await prisma.activityResult.count({ where: { assignmentId } });
    const res = await submit(payload({ syncedFrom: "CLOUD" }), studentToken);
    expect(res.status).toBe(400);
    expect(await prisma.activityResult.count({ where: { assignmentId } })).toBe(before);
  });

  it("rejects uploads once the device is unbound (F9)", async () => {
    const before = await prisma.activityResult.count({ where: { assignmentId } });
    await prisma.deviceBinding.update({
      where: { id: bindingId },
      data: { status: "UNBOUND", unboundAt: new Date() },
    });
    const res = await submit(payload(), studentToken);
    expect(res.status).toBe(401);
    expect(await prisma.activityResult.count({ where: { assignmentId } })).toBe(before);
  });
});
