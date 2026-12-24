import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { signStudentSession } from "@/lib/jwt";
import { loginStaff } from "@/lib/services/auth";
import { sha256Hex } from "@/lib/api-helpers";
import { confirmBinding } from "@/lib/services/binding";
import { POST as unbindRoute } from "@/app/api/teacher/bindings/unbind/route";
import { POST as submitResultRoute } from "@/app/api/student/results/route";

/**
 * T8.3 two-mode unbind against the real database:
 *  - SAFE: skipping the sync requires the loss acknowledgement; after unbind
 *    the old device token can no longer upload
 *  - FORCE: teacher password + irreversible acknowledgement; instant effect
 *  - both modes keep every result row (history/stars fully preserved) and a
 *    new tablet can bind the same child afterwards
 */

const staffAccount = { email: "farah@brightpath.test", password: "Test1234!" };

let staffToken = "";
let classId = "";
let classCode = "";
let otherClassId = "";
let otherStudentId = "";
let studentId = "";
let bindingId = "";
let assignmentId = "";
let studentToken = "";
let reboundBindingId = "";

function staffRequest(body: Record<string, unknown>, token = staffToken): Request {
  return new Request("http://localhost/api/teacher/bindings/unbind", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

function submit(body: Record<string, unknown>, token: string): Promise<Response> {
  return submitResultRoute(
    new Request("http://localhost/api/student/results", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

beforeAll(async () => {
  const login = await loginStaff(staffAccount.email, staffAccount.password);
  if (!login.ok) throw new Error(login.error);
  staffToken = login.data.token;

  const activity = await repo.learningActivity.findFirst({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!activity) throw new Error("Seed data missing: run npm run db:seed first");

  const teacherUser = await repo.user.findUniqueOrThrow({
    where: { email: staffAccount.email },
    select: { id: true },
  });

  const klass = await repo.learningClass.create({
    data: {
      name: "Unbind Test Class",
      classCode: `UBT${Date.now().toString(36).slice(-3).toUpperCase()}`,
      teacherId: teacherUser.id,
    },
  });
  classId = klass.id;
  classCode = klass.classCode;

  // A child in an unassigned class: this teacher must not be able to unbind.
  const other = await repo.learningClass.create({
    data: {
      name: "Unbind Other Class",
      classCode: `UBO${Date.now().toString(36).slice(-3).toUpperCase()}`,
    },
  });
  otherClassId = other.id;
  const otherStudent = await repo.student.create({
    data: { displayName: "Unbind Stranger", avatar: "owl", classId: other.id },
  });
  otherStudentId = otherStudent.id;

  const student = await repo.student.create({
    data: { displayName: "Unbind Test Kid", avatar: "frog", classId },
  });
  studentId = student.id;

  const binding = await repo.deviceBinding.create({
    data: { studentId, tokenHash: sha256Hex(`unbind-old-${studentId}`) },
  });
  bindingId = binding.id;

  const assignment = await repo.assignment.create({
    data: { activityId: activity.id, studentId, difficulty: "NORMAL" },
  });
  assignmentId = assignment.id;

  studentToken = await signStudentSession({ studentId, bindingId });

  const first = await submit(
    {
      resultId: randomUUID(),
      assignmentId,
      activityRevision: 1,
      correctCount: 1,
      totalItems: 1,
      durationMs: 5000,
      completedAt: new Date().toISOString(),
    },
    studentToken,
  );
  if (first.status !== 200) throw new Error(`setup submit failed: ${first.status}`);
});

afterAll(async () => {
  if (studentId) {
    await repo.studentReward.deleteMany({ where: { studentId } });
    await repo.activityAttempt.deleteMany({ where: { studentId } });
    await repo.assignment.deleteMany({ where: { studentId } });
  }
  const bindingIds = [bindingId, reboundBindingId].filter(Boolean);
  if (bindingIds.length > 0) {
    await repo.deviceBinding.deleteMany({ where: { id: { in: bindingIds } } });
  }
  // Any extra rebind rows created by confirmBinding in this test class.
  if (studentId) {
    await repo.deviceBinding.deleteMany({ where: { studentId } });
  }
  if (studentId) await repo.student.deleteMany({ where: { id: studentId } });
  if (otherStudentId) {
    await repo.student.deleteMany({ where: { id: otherStudentId } });
  }
  if (classId) await repo.learningClass.deleteMany({ where: { id: classId } });
  if (otherClassId) await repo.learningClass.deleteMany({ where: { id: otherClassId } });
  await closeDatabase();
});

describe("POST /api/teacher/bindings/unbind", () => {
  it("safe mode refuses to skip the sync without an explicit warning ack", async () => {
    const res = await unbindRoute(
      staffRequest({ studentId, mode: "SAFE", skipSync: true }),
    );
    expect(res.status).toBe(400);
    expect(await res.text()).toMatch(/lost/i);

    const binding = await repo.deviceBinding.findUnique({ where: { id: bindingId } });
    expect(binding?.status).toBe("ACTIVE");
  });

  it("safe mode unbinds after the warning ack and kills the old token", async () => {
    const res = await unbindRoute(
      staffRequest({
        studentId,
        mode: "SAFE",
        skipSync: true,
        acknowledgeLoss: true,
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      mode: string;
      unboundAt: string;
      historyPreserved: boolean;
    };
    expect(data.mode).toBe("SAFE");
    expect(data.historyPreserved).toBe(true);

    const binding = await repo.deviceBinding.findUnique({ where: { id: bindingId } });
    expect(binding?.status).toBe("UNBOUND");
    expect(binding?.unboundAt).not.toBeNull();

    const upload = await submit(
      {
        resultId: randomUUID(),
        assignmentId,
        activityRevision: 1,
        correctCount: 1,
        totalItems: 1,
        durationMs: 5000,
        completedAt: new Date().toISOString(),
      },
      studentToken,
    );
    expect(upload.status).toBe(401);

    const kept = await repo.activityAttempt.count({ where: { studentId } });
    expect(kept).toBe(1);
  });

  it("lets a new tablet bind the same child with history intact", async () => {
    const rebound = await confirmBinding({
      classCode,
      studentId,
      tokenHash: sha256Hex(`unbind-new-${studentId}`),
      teacherEmail: staffAccount.email,
      teacherPassword: staffAccount.password,
    });
    expect(rebound.ok).toBe(true);

    const active = await repo.deviceBinding.findFirst({
      where: { studentId, status: "ACTIVE" },
    });
    expect(active).not.toBeNull();
    reboundBindingId = active?.id ?? "";
    expect(reboundBindingId).not.toBe(bindingId);

    const kept = await repo.activityAttempt.count({ where: { studentId } });
    expect(kept).toBe(1);
  });

  it("force mode requires the teacher password and the irreversible warning", async () => {
    const wrongPassword = await unbindRoute(
      staffRequest({
        studentId,
        mode: "FORCE",
        password: "not-my-password",
        acknowledgeLoss: true,
      }),
    );
    expect(wrongPassword.status).toBe(401);

    const noAck = await unbindRoute(
      staffRequest({
        studentId,
        mode: "FORCE",
        password: staffAccount.password,
      }),
    );
    expect(noAck.status).toBe(400);

    const active = await repo.deviceBinding.findFirst({
      where: { studentId, status: "ACTIVE" },
    });
    expect(active?.id).toBe(reboundBindingId);
  });

  it("force mode unbinds immediately when everything is confirmed", async () => {
    const res = await unbindRoute(
      staffRequest({
        studentId,
        mode: "FORCE",
        password: staffAccount.password,
        acknowledgeLoss: true,
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { mode: string; historyPreserved: boolean };
    expect(data.mode).toBe("FORCE");
    expect(data.historyPreserved).toBe(true);

    const binding = await repo.deviceBinding.findUnique({
      where: { id: reboundBindingId },
    });
    expect(binding?.status).toBe("UNBOUND");

    const kept = await repo.activityAttempt.count({ where: { studentId } });
    expect(kept).toBe(1);

    const nothing = await unbindRoute(staffRequest({ studentId, mode: "SAFE" }));
    expect(nothing.status).toBe(404);
  });

  it("rejects student tokens and unknown modes", async () => {
    const studentCaller = await unbindRoute(
      staffRequest({ studentId, mode: "SAFE" }, studentToken),
    );
    expect(studentCaller.status).toBe(403);

    const badMode = await unbindRoute(
      staffRequest({ studentId, mode: "WHATEVER" }),
    );
    expect(badMode.status).toBe(400);
  });

  it("refuses to unbind a child in another teacher's class", async () => {
    const res = await unbindRoute(
      staffRequest({ studentId: otherStudentId, mode: "SAFE" }),
    );
    expect(res.status).toBe(403);
    expect((await res.json()).error).toContain("not in your class");
  });
});
