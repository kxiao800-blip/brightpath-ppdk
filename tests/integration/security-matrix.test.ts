import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { signStudentSession } from "@/lib/jwt";
import { loginStaff } from "@/lib/services/auth";
import { sha256Hex } from "@/lib/api-helpers";

import * as classesRoute from "@/app/api/teacher/classes/route";
import * as classDetailRoute from "@/app/api/teacher/classes/[classId]/route";
import * as studentsRoute from "@/app/api/teacher/students/route";
import * as studentDetailRoute from "@/app/api/teacher/students/[studentId]/route";
import * as teachersRoute from "@/app/api/teacher/teachers/route";
import * as teacherDetailRoute from "@/app/api/teacher/teachers/[userId]/route";
import * as activitiesRoute from "@/app/api/teacher/activities/route";
import * as activityDetailRoute from "@/app/api/teacher/activities/[activityId]/route";
import * as assignmentsRoute from "@/app/api/teacher/assignments/route";
import * as reportsRoute from "@/app/api/teacher/reports/route";
import * as reportDetailRoute from "@/app/api/teacher/reports/[studentId]/route";
import * as unbindRoute from "@/app/api/teacher/bindings/unbind/route";
import * as studentActivitiesRoute from "@/app/api/student/activities/route";
import * as studentActivityDetailRoute from "@/app/api/student/activities/[assignmentId]/route";
import * as studentProgressRoute from "@/app/api/student/progress/route";
import * as studentResultsRoute from "@/app/api/student/results/route";
import { POST as confirmBindingRoute } from "@/app/api/binding/confirm/route";
import { createTeacher } from "@/lib/services/teachers";

/**
 * T9.4 security matrix (PRD §3 role matrix, §9.2 isolation):
 *  - every staff route: anonymous -> 401, student token -> 403
 *  - every student route: anonymous -> 401, staff token -> 403
 *  - admin-only routes stay closed to teachers (403)
 *  - teacher one-shot binding confirmation: missing/wrong credentials are
 *    rejected and the response never carries any staff credential
 *  - one student can never read or write another student's assignment
 * All guards run before any write, so this suite leaves no residue beyond the
 * temporary fixtures removed in afterAll.
 */

const teacherAccount = { email: "farah@brightpath.test", password: "Test1234!" };
const adminAccount = { email: "admin@brightpath.test", password: "Test1234!" };

let teacherToken = "";
let adminToken = "";
let studentToken = "";
let classId = "";
let classCode = "";
let studentAId = "";
let studentBId = "";
let bindingAId = "";
let assignmentBId = "";

function reqFor(
  path: string,
  method: string,
  body?: unknown,
  token?: string | null,
): Request {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function studentParams() {
  return { params: Promise.resolve({ studentId: studentAId }) };
}

function activityParams() {
  return { params: Promise.resolve({ activityId: "any-activity-id" }) };
}

function assignmentParams(assignmentId: string) {
  return { params: Promise.resolve({ assignmentId }) };
}

interface RouteCase {
  name: string;
  run: (token: string | null) => Promise<Response>;
}

const staffCases: RouteCase[] = [
  {
    name: "GET /api/teacher/classes",
    run: (t) => classesRoute.GET(reqFor("/api/teacher/classes", "GET", undefined, t)),
  },
  {
    name: "POST /api/teacher/classes",
    run: (t) =>
      classesRoute.POST(reqFor("/api/teacher/classes", "POST", { name: "Matrix Class" }, t)),
  },
  {
    name: "PATCH /api/teacher/classes/[classId]",
    run: (t) =>
      classDetailRoute.PATCH(
        reqFor("/api/teacher/classes/x", "PATCH", { teacherId: null }, t),
        { params: Promise.resolve({ classId: "irrelevant" }) },
      ),
  },
  {
    name: "GET /api/teacher/students",
    run: (t) => studentsRoute.GET(reqFor("/api/teacher/students", "GET", undefined, t)),
  },
  {
    name: "POST /api/teacher/students",
    run: (t) =>
      studentsRoute.POST(
        reqFor(
          "/api/teacher/students",
          "POST",
          { classId: "irrelevant", displayName: "Matrix Kid", avatar: "cat" },
          t,
        ),
      ),
  },
  {
    name: "PATCH /api/teacher/students/[studentId]",
    run: (t) =>
      studentDetailRoute.PATCH(
        reqFor("/api/teacher/students/x", "PATCH", { displayName: "Renamed" }, t),
        studentParams(),
      ),
  },
  {
    name: "DELETE /api/teacher/students/[studentId]",
    run: (t) =>
      studentDetailRoute.DELETE(
        reqFor("/api/teacher/students/x", "DELETE", undefined, t),
        studentParams(),
      ),
  },
  {
    name: "GET /api/teacher/teachers",
    run: (t) => teachersRoute.GET(reqFor("/api/teacher/teachers", "GET", undefined, t)),
  },
  {
    name: "POST /api/teacher/teachers",
    run: (t) =>
      teachersRoute.POST(
        reqFor(
          "/api/teacher/teachers",
          "POST",
          { name: "Matrix Teacher", email: "matrix@brightpath.test", password: "Test1234!" },
          t,
        ),
      ),
  },
  {
    name: "PATCH /api/teacher/teachers/[userId]",
    run: (t) =>
      teacherDetailRoute.PATCH(
        reqFor("/api/teacher/teachers/x", "PATCH", { newPassword: "Test1234!" }, t),
        { params: Promise.resolve({ userId: "irrelevant" }) },
      ),
  },
  {
    name: "GET /api/teacher/activities",
    run: (t) => activitiesRoute.GET(reqFor("/api/teacher/activities", "GET", undefined, t)),
  },
  {
    name: "POST /api/teacher/activities",
    run: (t) =>
      activitiesRoute.POST(
        reqFor("/api/teacher/activities", "POST", { titleEn: "Matrix Activity" }, t),
      ),
  },
  {
    name: "GET /api/teacher/activities/[activityId]",
    run: (t) =>
      activityDetailRoute.GET(
        reqFor("/api/teacher/activities/x", "GET", undefined, t),
        activityParams(),
      ),
  },
  {
    name: "PATCH /api/teacher/activities/[activityId]",
    run: (t) =>
      activityDetailRoute.PATCH(
        reqFor("/api/teacher/activities/x", "PATCH", { titleEn: "Renamed" }, t),
        activityParams(),
      ),
  },
  {
    name: "DELETE /api/teacher/activities/[activityId]",
    run: (t) =>
      activityDetailRoute.DELETE(
        reqFor("/api/teacher/activities/x", "DELETE", undefined, t),
        activityParams(),
      ),
  },
  {
    name: "POST /api/teacher/assignments",
    run: (t) =>
      assignmentsRoute.POST(
        reqFor(
          "/api/teacher/assignments",
          "POST",
          { activityId: "irrelevant", studentIds: [], difficulty: "EASY" },
          t,
        ),
      ),
  },
  {
    name: "GET /api/teacher/reports",
    run: (t) => reportsRoute.GET(reqFor("/api/teacher/reports", "GET", undefined, t)),
  },
  {
    name: "GET /api/teacher/reports/[studentId]",
    run: (t) =>
      reportDetailRoute.GET(
        reqFor("/api/teacher/reports/x", "GET", undefined, t),
        studentParams(),
      ),
  },
  {
    name: "POST /api/teacher/bindings/unbind",
    run: (t) =>
      unbindRoute.POST(
        reqFor("/api/teacher/bindings/unbind", "POST", { studentId: "x", mode: "SAFE" }, t),
      ),
  },
];

const studentCases: RouteCase[] = [
  {
    name: "GET /api/student/activities",
    run: (t) => studentActivitiesRoute.GET(reqFor("/api/student/activities", "GET", undefined, t)),
  },
  {
    name: "GET /api/student/activities/[assignmentId]",
    run: (t) =>
      studentActivityDetailRoute.GET(
        reqFor("/api/student/activities/x", "GET", undefined, t),
        assignmentParams("irrelevant"),
      ),
  },
  {
    name: "GET /api/student/progress",
    run: (t) => studentProgressRoute.GET(reqFor("/api/student/progress", "GET", undefined, t)),
  },
  {
    name: "POST /api/student/results",
    run: (t) =>
      studentResultsRoute.POST(
        reqFor("/api/student/results", "POST", { resultId: randomUUID() }, t),
      ),
  },
];

beforeAll(async () => {
  const teacherLogin = await loginStaff(teacherAccount.email, teacherAccount.password);
  if (!teacherLogin.ok) throw new Error(teacherLogin.error);
  teacherToken = teacherLogin.data.token;

  const adminLogin = await loginStaff(adminAccount.email, adminAccount.password);
  if (!adminLogin.ok) throw new Error(adminLogin.error);
  adminToken = adminLogin.data.token;

  const activity = await repo.learningActivity.findFirst({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!activity) throw new Error("Seed data missing: run npm run db:seed first");

  const teacher = await repo.user.findUniqueOrThrow({ where: { email: teacherAccount.email } });
  const klass = await repo.learningClass.create({
    data: {
      name: "Security Matrix Class",
      teacherId: teacher.id,
      classCode: `SMX${Date.now().toString(36).slice(-3).toUpperCase()}`,
    },
  });
  classId = klass.id;
  classCode = klass.classCode;

  const studentA = await repo.student.create({
    data: { displayName: "Matrix Kid A", avatar: "cat", classId },
  });
  studentAId = studentA.id;

  const studentB = await repo.student.create({
    data: { displayName: "Matrix Kid B", avatar: "fox", classId },
  });
  studentBId = studentB.id;

  const bindingA = await repo.deviceBinding.create({
    data: { studentId: studentAId, tokenHash: sha256Hex(`matrix-device-${studentAId}`) },
  });
  bindingAId = bindingA.id;

  const assignmentB = await repo.assignment.create({
    data: { activityId: activity.id, studentId: studentBId, difficulty: "NORMAL" },
  });
  assignmentBId = assignmentB.id;

  studentToken = await signStudentSession({ studentId: studentAId, bindingId: bindingAId });
});

afterAll(async () => {
  if (studentBId) {
    await repo.studentReward.deleteMany({ where: { studentId: studentBId } });
    await repo.activityAttempt.deleteMany({ where: { studentId: studentBId } });
    await repo.assignment.deleteMany({ where: { studentId: studentBId } });
  }
  if (studentAId) {
    await repo.deviceBinding.deleteMany({ where: { studentId: studentAId } });
  }
  if (studentBId) {
    await repo.deviceBinding.deleteMany({ where: { studentId: studentBId } });
  }
  const ids = [studentAId, studentBId].filter(Boolean);
  if (ids.length > 0) {
    await repo.student.deleteMany({ where: { id: { in: ids } } });
  }
  if (classId) await repo.learningClass.deleteMany({ where: { id: classId } });
  await closeDatabase();
});

describe("staff API surface rejects the wrong caller", () => {
  it.each(staffCases)("$name", async ({ run }) => {
    const anonymous = await run(null);
    expect(anonymous.status).toBe(401);
    expect(Object.keys(await anonymous.json())).toEqual(["error"]);

    const asStudent = await run(studentToken);
    expect(asStudent.status).toBe(403);
    expect(Object.keys(await asStudent.json())).toEqual(["error"]);
  });

  it("keeps admin-only routes closed to teachers", async () => {
    const classCreate = await classesRoute.POST(
      reqFor("/api/teacher/classes", "POST", { name: "Matrix Denied" }, teacherToken),
    );
    expect(classCreate.status).toBe(403);

    const classAssign = await classDetailRoute.PATCH(
      reqFor("/api/teacher/classes/x", "PATCH", { teacherId: null }, teacherToken),
      { params: Promise.resolve({ classId: "irrelevant" }) },
    );
    expect(classAssign.status).toBe(403);

    const teacherList = await teachersRoute.GET(
      reqFor("/api/teacher/teachers", "GET", undefined, teacherToken),
    );
    expect(teacherList.status).toBe(403);

    const teacherCreate = await teachersRoute.POST(
      reqFor(
        "/api/teacher/teachers",
        "POST",
        { name: "Denied", email: "denied@brightpath.test", password: "Test1234!" },
        teacherToken,
      ),
    );
    expect(teacherCreate.status).toBe(403);

    const teacherReset = await teacherDetailRoute.PATCH(
      reqFor("/api/teacher/teachers/x", "PATCH", { newPassword: "Test1234!" }, teacherToken),
      { params: Promise.resolve({ userId: "irrelevant" }) },
    );
    expect(teacherReset.status).toBe(403);

    const noAccidentalWrite = await repo.learningClass.findFirst({
      where: { name: "Matrix Denied" },
    });
    expect(noAccidentalWrite).toBeNull();
  });

  it("still lets an admin through the admin-only routes", async () => {
    const res = await teachersRoute.GET(
      reqFor("/api/teacher/teachers", "GET", undefined, adminToken),
    );
    expect(res.status).toBe(200);
  });
});

describe("student API surface rejects staff callers", () => {
  it.each(studentCases)("$name", async ({ run }) => {
    const anonymous = await run(null);
    expect(anonymous.status).toBe(401);
    expect(Object.keys(await anonymous.json())).toEqual(["error"]);

    const asTeacher = await run(teacherToken);
    expect(asTeacher.status).toBe(403);
    expect(Object.keys(await asTeacher.json())).toEqual(["error"]);
  });
});

describe("binding confirmation never trusts the tablet alone", () => {
  const base = () => ({
    classCode,
    studentId: studentBId,
    deviceToken: `matrix-confirm-${randomUUID()}`,
  });

  it("requires the teacher credentials (400, no credential in the reply)", async () => {
    const res = await confirmBindingRoute(
      reqFor("/api/binding/confirm", "POST", base()),
    );
    expect(res.status).toBe(400);
    expect(Object.keys(await res.json())).toEqual(["error"]);
    expect(
      await repo.deviceBinding.count({ where: { studentId: studentBId, status: "ACTIVE" } }),
    ).toBe(0);
  });

  it("rejects wrong teacher credentials with 401 and binds nothing", async () => {
    const res = await confirmBindingRoute(
      reqFor("/api/binding/confirm", "POST", {
        ...base(),
        teacherEmail: teacherAccount.email,
        teacherPassword: "not-the-password",
      }),
    );
    expect(res.status).toBe(401);
    expect(Object.keys(await res.json())).toEqual(["error"]);
    expect(
      await repo.deviceBinding.count({ where: { studentId: studentBId, status: "ACTIVE" } }),
    ).toBe(0);
  });

  it("rejects another teacher without reserving the device or student", async () => {
    const input = base();
    const password = randomUUID();
    const other = await createTeacher("admin", {
      name: "Other teacher", email: `other-${randomUUID()}@example.test`, password,
    });
    if (!other.ok) throw new Error(other.error);
    try {
      const res = await confirmBindingRoute(
        reqFor("/api/binding/confirm", "POST", {
          ...input, teacherEmail: other.data.email, teacherPassword: password,
        }),
      );
      expect(res.status).toBe(403);
      expect(Object.keys(await res.json())).toEqual(["error"]);
      expect(await repo.deviceBinding.count({ where: { studentId: studentBId } })).toBe(0);
      expect(await repo.deviceBinding.count({ where: { tokenHash: sha256Hex(input.deviceToken) } })).toBe(0);
    } finally {
      await repo.user.deleteMany({ where: { id: other.data.id } });
    }
  });

  it("returns student info only after a valid confirmation", async () => {
    const deviceToken = `matrix-confirm-ok-${randomUUID()}`;
    const res = await confirmBindingRoute(
      reqFor("/api/binding/confirm", "POST", {
        ...base(),
        deviceToken,
        teacherEmail: teacherAccount.email,
        teacherPassword: teacherAccount.password,
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { student?: { displayName?: string } };
    expect(Object.keys(body)).toEqual(["student"]);
    expect(body.student?.displayName).toBe("Matrix Kid B");

    const created = await repo.deviceBinding.findFirst({
      where: { studentId: studentBId, status: "ACTIVE" },
    });
    expect(created).not.toBeNull();
    // Only the SHA-256 hash is persisted, never the raw device token.
    expect(created?.tokenHash).toBe(sha256Hex(deviceToken));
    expect(JSON.stringify(body)).not.toMatch(/teacherEmail|teacherPassword|Bearer /);
  });
});

describe("cross-student isolation", () => {
  it("hides another student's assignment behind 404", async () => {
    const res = await studentActivityDetailRoute.GET(
      reqFor("/api/student/activities/x", "GET", undefined, studentToken),
      assignmentParams(assignmentBId),
    );
    expect(res.status).toBe(404);
    expect(Object.keys(await res.json())).toEqual(["error"]);

    const queue = await studentActivitiesRoute.GET(
      reqFor("/api/student/activities", "GET", undefined, studentToken),
    );
    expect(queue.status).toBe(200);
    const queueBody = (await queue.json()) as Array<{ assignmentId: string }>;
    expect(queueBody.some((item) => item.assignmentId === assignmentBId)).toBe(false);
  });

  it("refuses to record a result against another student's assignment", async () => {
    const res = await studentResultsRoute.POST(
      reqFor(
        "/api/student/results",
        "POST",
        {
          resultId: randomUUID(),
          assignmentId: assignmentBId,
          activityRevision: 1,
          correctCount: 1,
          totalItems: 1,
          durationMs: 1000,
          completedAt: new Date().toISOString(),
        },
        studentToken,
      ),
    );
    expect(res.status).toBe(404);
    expect(await repo.activityAttempt.count({ where: { assignmentId: assignmentBId } })).toBe(0);
  });
});
