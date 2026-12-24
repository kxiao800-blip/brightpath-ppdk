import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { signStudentSession } from "@/lib/jwt";
import { loginStaff } from "@/lib/services/auth";
import { sha256Hex } from "@/lib/api-helpers";
import { GET as classReportRoute } from "@/app/api/teacher/reports/route";
import { GET as studentReportRoute } from "@/app/api/teacher/reports/[studentId]/route";

/**
 * T8.2 three-layer report against the real database.
 *
 * Fixture shape (5 children):
 *   green  — 3/3 completed, active today
 *   yellow — 3/5 completed (60%), active today
 *   red    — 1/5 completed (<60%)
 *   red    — 1 assignment, never completed, silent for 20 days
 *   none   — nothing assigned (neutral, never red)
 *
 * Also asserts the payload contains no "unsynced/pending" wording anywhere
 * (a teacher's browser cannot know what is still queued on a tablet).
 */

const staffAccount = { email: "farah@brightpath.test", password: "Test1234!" };
const OFFLINE_RESULT_ID = randomUUID();

let staffToken = "";
let classId = "";
let otherClassId = "";
let otherStudentId = "";
let activityIds: string[] = [];
const students: Array<{ id: string; displayName: string }> = [];
const bindingIds: string[] = [];
let offlineResultAssignmentId = "";
let offlineResultStudentId = "";
let studentToken = "";

function staffRequest(path: string): Request {
  return new Request(`http://localhost${path}`, {
    headers: { authorization: `Bearer ${staffToken}` },
  });
}

async function addStudent(name: string, avatar: string, seenDaysAgo: number | null) {
  const student = await repo.student.create({
    data: { displayName: name, avatar, classId },
  });
  const binding = await repo.deviceBinding.create({
    data: {
      studentId: student.id,
      tokenHash: sha256Hex(`report-${student.id}`),
      lastSeenAt:
        seenDaysAgo === null
          ? null
          : new Date(Date.now() - seenDaysAgo * 24 * 60 * 60 * 1000),
    },
  });
  students.push({ id: student.id, displayName: name });
  bindingIds.push(binding.id);
  return student.id;
}

async function assignAndBest(
  studentId: string,
  count: number,
  completed: number,
): Promise<string[]> {
  const created: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const assignment = await repo.assignment.create({
      data: {
        studentId,
        activityId: activityIds[index % activityIds.length],
        difficulty: "NORMAL",
      },
    });
    created.push(assignment.id);
    if (index < completed) {
      await repo.studentReward.create({
        data: {
          assignmentId: assignment.id,
          studentId,
          bestStars: index % 2 === 0 ? 3 : 2,
          achievedAt: new Date(),
          resultId: randomUUID(),
        },
      });
    }
  }
  return created;
}

beforeAll(async () => {
  const login = await loginStaff(staffAccount.email, staffAccount.password);
  if (!login.ok) throw new Error(login.error);
  staffToken = login.data.token;

  const activities = await repo.learningActivity.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
    take: 5,
    select: { id: true },
  });
  if (activities.length < 5) {
    throw new Error("Seed data missing: run npm run db:seed first");
  }
  activityIds = activities.map((activity) => activity.id);

  const teacherUser = await repo.user.findUniqueOrThrow({
    where: { email: staffAccount.email },
    select: { id: true },
  });

  const klass = await repo.learningClass.create({
    data: {
      name: "Report Test Class",
      classCode: `RPT${Date.now().toString(36).slice(-3).toUpperCase()}`,
      teacherId: teacherUser.id,
    },
  });
  classId = klass.id;

  // Another teacher's (unassigned) class: the report API must refuse it.
  const other = await repo.learningClass.create({
    data: {
      name: "Report Other Class",
      classCode: `RPO${Date.now().toString(36).slice(-3).toUpperCase()}`,
    },
  });
  otherClassId = other.id;
  const otherStudent = await repo.student.create({
    data: { displayName: "Report Stranger", avatar: "bunny", classId: other.id },
  });
  otherStudentId = otherStudent.id;

  const greenId = await addStudent("Report Green", "fox", 0);
  const yellowId = await addStudent("Report Yellow", "cat", 0);
  const redLowId = await addStudent("Report Red Low", "panda", 0);
  const redQuietId = await addStudent("Report Red Quiet", "owl", 20);
  await addStudent("Report Nobody", "bunny", null);

  await assignAndBest(greenId, 3, 3);
  await assignAndBest(yellowId, 5, 3);
  const redAssignments = await assignAndBest(redLowId, 5, 1);
  await assignAndBest(redQuietId, 1, 0);

  // Offline backfill: completed without a network, uploaded later (F8).
  offlineResultStudentId = redLowId;
  offlineResultAssignmentId = redAssignments[1];
  await repo.activityAttempt.create({
    data: {
      id: OFFLINE_RESULT_ID,
      assignmentId: offlineResultAssignmentId,
      studentId: offlineResultStudentId,
      activityRevision: 1,
      correctCount: 2,
      totalItems: 3,
      durationMs: 45000,
      completedAt: new Date(),
      syncedFrom: "OFFLINE_SYNC",
    },
  });

  studentToken = await signStudentSession({
    studentId: greenId,
    bindingId: bindingIds[0],
  });
});

afterAll(async () => {
  const ids = students.map((student) => student.id);
  if (ids.length > 0) {
    await repo.studentReward.deleteMany({ where: { studentId: { in: ids } } });
    await repo.activityAttempt.deleteMany({ where: { studentId: { in: ids } } });
    await repo.assignment.deleteMany({ where: { studentId: { in: ids } } });
  }
  if (bindingIds.length > 0) {
    await repo.deviceBinding.deleteMany({ where: { id: { in: bindingIds } } });
  }
  if (ids.length > 0) {
    await repo.student.deleteMany({ where: { id: { in: ids } } });
  }
  if (otherStudentId) {
    await repo.student.deleteMany({ where: { id: otherStudentId } });
  }
  if (classId) await repo.learningClass.deleteMany({ where: { id: classId } });
  if (otherClassId) await repo.learningClass.deleteMany({ where: { id: otherClassId } });
  await closeDatabase();
});

describe("GET /api/teacher/reports", () => {
  it("classifies the five fixture children into the three layers", async () => {
    const res = await classReportRoute(
      staffRequest(`/api/teacher/reports?classId=${classId}`),
    );
    expect(res.status).toBe(200);
    const report = (await res.json()) as {
      summary: { green: number; yellow: number; red: number; none: number };
      students: Array<{
        displayName: string;
        level: string;
        progressPercent: number;
        totalStars: number;
        assignedCount: number;
        daysInactive: number | null;
      }>;
    };

    expect(report.summary).toEqual({ green: 1, yellow: 1, red: 2, none: 1 });

    const byName = new Map(report.students.map((row) => [row.displayName, row]));
    expect(byName.get("Report Green")?.level).toBe("green");
    expect(byName.get("Report Green")?.totalStars).toBe(8);
    expect(byName.get("Report Yellow")?.level).toBe("yellow");
    expect(byName.get("Report Yellow")?.progressPercent).toBe(60);
    expect(byName.get("Report Red Low")?.level).toBe("red");
    expect(byName.get("Report Red Quiet")?.level).toBe("red");
    expect(byName.get("Report Red Quiet")?.daysInactive).toBe(20);
    expect(byName.get("Report Nobody")?.level).toBe("none");
    expect(byName.get("Report Nobody")?.assignedCount).toBe(0);
  });

  it("never mentions unsynced or pending counts", async () => {
    const res = await classReportRoute(
      staffRequest(`/api/teacher/reports?classId=${classId}`),
    );
    const text = await res.text();
    expect(text).not.toMatch(/unsynced|un-synced|pending|not synced/i);

    const detail = await studentReportRoute(
      staffRequest(`/api/teacher/reports/${students[2].id}`),
      { params: Promise.resolve({ studentId: students[2].id }) },
    );
    const detailText = await detail.text();
    expect(detailText).not.toMatch(/unsynced|un-synced|pending|not synced/i);
  });

  it("returns student detail with offline backfill labelled and revision kept", async () => {
    const res = await studentReportRoute(
      staffRequest(`/api/teacher/reports/${offlineResultStudentId}`),
      { params: Promise.resolve({ studentId: offlineResultStudentId }) },
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      student: { displayName: string; className: string; bound: boolean };
      totals: { totalStars: number; assignedCount: number; level: string };
      activities: Array<{ bestStars: number }>;
      history: Array<{
        resultId: string;
        activityRevision: number;
        stars: number;
        syncedFrom: string;
      }>;
    };

    expect(data.student.displayName).toBe("Report Red Low");
    expect(data.student.className).toBe("Report Test Class");
    expect(data.student.bound).toBe(true);
    expect(data.totals.level).toBe("red");
    expect(data.history).toHaveLength(1);
    expect(data.history[0]).toMatchObject({
      resultId: OFFLINE_RESULT_ID,
      activityRevision: 1,
      stars: 2,
      syncedFrom: "OFFLINE_SYNC",
    });
    expect(data.activities.length).toBe(5);
  });

  it("rejects a missing class, unknown student and student tokens", async () => {
    expect(
      (await classReportRoute(staffRequest("/api/teacher/reports"))).status,
    ).toBe(400);
    expect(
      (await classReportRoute(staffRequest("/api/teacher/reports?classId=nope"))).status,
    ).toBe(404);

    const unknown = await studentReportRoute(
      staffRequest("/api/teacher/reports/nope"),
      { params: Promise.resolve({ studentId: "nope" }) },
    );
    expect(unknown.status).toBe(404);

    const studentCaller = await classReportRoute(
      new Request(`http://localhost/api/teacher/reports?classId=${classId}`, {
        headers: { authorization: `Bearer ${studentToken}` },
      }),
    );
    expect(studentCaller.status).toBe(403);
  });

  it("refuses reports for a class or child owned by another teacher", async () => {
    const otherClass = await classReportRoute(
      staffRequest(`/api/teacher/reports?classId=${otherClassId}`),
    );
    expect(otherClass.status).toBe(403);
    expect((await otherClass.json()).error).toContain("not assigned");

    const otherStudent = await studentReportRoute(
      staffRequest(`/api/teacher/reports/${otherStudentId}`),
      { params: Promise.resolve({ studentId: otherStudentId }) },
    );
    expect(otherStudent.status).toBe(403);
    expect((await otherStudent.json()).error).toContain("not in your class");
  });
});
