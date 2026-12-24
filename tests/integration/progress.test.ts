import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { signStudentSession } from "@/lib/jwt";
import { loginStaff } from "@/lib/services/auth";
import { sha256Hex } from "@/lib/api-helpers";
import { GET as getProgress } from "@/app/api/student/progress/route";

/**
 * T5.4 integration: the "My stars" payload over the real database.
 * Locks the two product rules that matter for F6/§9.1:
 *  - the total is the sum of per-assignment bests (replays never inflate it)
 *  - the payload carries no percentage/score fields, only stars and badges
 */

const staffAccount = { email: "farah@brightpath.test", password: "Test1234!" };

let studentId = "";
let bindingId = "";
let classId = "";
let assignmentIds: string[] = [];
let studentToken = "";

function request(token: string | null): Request {
  return new Request("http://localhost/api/student/progress", {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

beforeAll(async () => {
  const activities = await repo.learningActivity.findMany({
    where: { engineType: "PAIRING", deletedAt: null },
    orderBy: { createdAt: "asc" },
    take: 2,
  });
  if (activities.length < 2) {
    throw new Error("Seed data missing: run npm run db:seed first");
  }

  const klass = await repo.learningClass.create({
    data: {
      name: "Progress Route Test Class",
      classCode: `PRG${Date.now().toString(36).slice(-3).toUpperCase()}`,
    },
  });
  classId = klass.id;

  const student = await repo.student.create({
    data: { displayName: "Progress Route Test", avatar: "fox", classId },
  });
  studentId = student.id;

  const binding = await repo.deviceBinding.create({
    data: { studentId, tokenHash: sha256Hex(`test-device-progress-${studentId}`) },
  });
  bindingId = binding.id;

  const created = [];
  for (const activity of activities) {
    created.push(
      await repo.assignment.create({
        data: { activityId: activity.id, studentId, difficulty: "NORMAL" },
      }),
    );
  }
  assignmentIds = created.map((assignment) => assignment.id);

  studentToken = await signStudentSession({ studentId, bindingId });
});

afterAll(async () => {
  if (studentId) await repo.studentReward.deleteMany({ where: { studentId } });
  if (studentId) await repo.activityAttempt.deleteMany({ where: { studentId } });
  if (assignmentIds.length > 0) {
    await repo.assignment.deleteMany({ where: { id: { in: assignmentIds } } });
  }
  if (bindingId) await repo.deviceBinding.deleteMany({ where: { id: bindingId } });
  if (studentId) await repo.student.deleteMany({ where: { id: studentId } });
  if (classId) await repo.learningClass.deleteMany({ where: { id: classId } });
  await closeDatabase();
});

describe("GET /api/student/progress", () => {
  it("rejects a missing token with 401", async () => {
    const res = await getProgress(request(null));
    expect(res.status).toBe(401);
  });

  it("rejects a staff token with 403", async () => {
    const login = await loginStaff(staffAccount.email, staffAccount.password);
    if (!login.ok) throw new Error(login.error);
    const res = await getProgress(request(login.data.token));
    expect(res.status).toBe(403);
  });

  it("starts at zero stars with one locked badge per assignment", async () => {
    const res = await getProgress(request(studentToken));
    expect(res.status).toBe(200);
    const progress = (await res.json()) as {
      totalStars: number;
      completedCount: number;
      totalActivities: number;
      items: Array<{ bestStars: number; completed: boolean; coverImageUrl: string | null }>;
    };
    expect(progress.totalActivities).toBe(2);
    expect(progress.totalStars).toBe(0);
    expect(progress.completedCount).toBe(0);
    expect(progress.items).toHaveLength(2);
    expect(progress.items.every((item) => item.bestStars === 0)).toBe(true);
    expect(progress.items.every((item) => item.completed === false)).toBe(true);
    expect(progress.items.every((item) => item.coverImageUrl !== null)).toBe(true);
  });

  it("sums per-assignment bests and exposes no score percentages", async () => {
    const completedAt = new Date();
    await repo.studentReward.create({
      data: {
        assignmentId: assignmentIds[0],
        studentId,
        bestStars: 3,
        achievedAt: completedAt,
        resultId: crypto.randomUUID(),
      },
    });
    await repo.studentReward.create({
      data: {
        assignmentId: assignmentIds[1],
        studentId,
        bestStars: 2,
        achievedAt: completedAt,
        resultId: crypto.randomUUID(),
      },
    });

    const res = await getProgress(request(studentToken));
    expect(res.status).toBe(200);
    const progress = (await res.json()) as {
      totalStars: number;
      completedCount: number;
      items: Array<{ bestStars: number; completed: boolean }>;
    };

    expect(progress.totalStars).toBe(5);
    expect(progress.completedCount).toBe(2);
    expect(progress.items.map((item) => item.bestStars).sort()).toEqual([2, 3]);
    expect(progress.items.every((item) => item.completed)).toBe(true);

    // F6: children see stars and badges, never accuracy percentages.
    const itemKeys = Object.keys(progress.items[0]);
    expect(itemKeys).not.toContain("accuracy");
    expect(itemKeys).not.toContain("score");
    expect(itemKeys).not.toContain("percentage");
  });
});
