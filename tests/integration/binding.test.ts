import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import {
  confirmBinding,
  listClassStudents,
  resolveStudentSession,
} from "@/lib/services/binding";

/**
 * M3 integration tests against the real Oracle database:
 * binding flow T3.2, second-instance rejection T3.6, and session
 * resolution T3.3 including the unbind-invalidation acceptance case.
 *
 * The class and students are created for this suite and removed afterwards.
 * They must NOT reuse the seeded classes: clearing bindings for seeded
 * students wiped real demo tablets (and any queued offline run) whenever the
 * full suite ran against the shared database.
 */

const TEST_CODE = `BND${Date.now().toString(36).slice(-3).toUpperCase()}`;
const OTHER_CODE = `OTH${Date.now().toString(36).slice(-3).toUpperCase()}`;
const TEACHER_OK = { email: "farah@brightpath.test", password: "Test1234!" };

function hash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

let classId = "";
let otherClassId = "";
let adiId = "";
let mayaId = "";
let raviId = "";
const studentIds: string[] = [];

beforeAll(async () => {
  const teacher = await repo.user.findUniqueOrThrow({ where: { email: TEACHER_OK.email } });
  const klass = await repo.learningClass.create({
    data: { name: "Binding Test Class", classCode: TEST_CODE, teacherId: teacher.id },
  });
  classId = klass.id;
  for (const [name, avatar] of [
    ["Bind Kid A", "cat"],
    ["Bind Kid B", "koala"],
    ["Bind Kid C", "fox"],
    ["Bind Kid D", "owl"],
  ] as const) {
    const student = await repo.student.create({
      data: { displayName: name, avatar, classId },
    });
    studentIds.push(student.id);
    if (name === "Bind Kid A") adiId = student.id;
    if (name === "Bind Kid B") mayaId = student.id;
  }

  const other = await repo.learningClass.create({
    data: { name: "Binding Other Class", classCode: OTHER_CODE },
  });
  otherClassId = other.id;
  const stranger = await repo.student.create({
    data: { displayName: "Bind Kid Z", avatar: "lion", classId: other.id },
  });
  raviId = stranger.id;
  studentIds.push(stranger.id);
});

beforeEach(async () => {
  // Clean only bindings owned by this suite's students.
  await repo.deviceBinding.deleteMany({
    where: { studentId: { in: studentIds } },
  });
});

afterAll(async () => {
  await repo.deviceBinding.deleteMany({
    where: { studentId: { in: studentIds } },
  });
  await repo.student.deleteMany({ where: { id: { in: studentIds } } });
  await repo.learningClass.deleteMany({ where: { id: { in: [classId, otherClassId] } } });
  await closeDatabase();
});

describe("T3.2 step 1: class code -> avatar wall", () => {
  it("returns the student list for a valid class code (case-insensitive)", async () => {
    const result = await listClassStudents(TEST_CODE.toLowerCase());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.className).toBe("Binding Test Class");
    expect(result.data.students.length).toBe(4);
    const adi = result.data.students.find((s) => s.displayName === "Bind Kid A");
    expect(adi).toBeDefined();
    expect(adi?.avatar).toBe("cat");
    expect(adi?.bound).toBe(false);
    // data minimization: no other fields exposed
    expect(Object.keys(adi ?? {}).sort()).toEqual([
      "avatar",
      "bound",
      "displayName",
      "id",
      "photoUrl",
    ]);
  });

  it("rejects an unknown class code with 404", async () => {
    const result = await listClassStudents("NOPE0000");
    expect(result).toEqual({ ok: false, status: 404, error: "Class code not found" });
  });

  it("rejects an empty class code with 400", async () => {
    const result = await listClassStudents("  ");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });
});

describe("T3.2 step 2: teacher-confirmed binding", () => {
  it("requires an administrator when the class has no assigned teacher", async () => {
    const input = {
      classCode: OTHER_CODE, studentId: raviId, tokenHash: hash(randomUUID()),
      teacherPassword: TEACHER_OK.password,
    };
    expect(await confirmBinding({ ...input, teacherEmail: TEACHER_OK.email }))
      .toMatchObject({ ok: false, status: 403 });
    expect(await confirmBinding({ ...input, teacherEmail: "ADM001" }))
      .toMatchObject({ ok: true });
  });

  it("binds a student after valid teacher verification and stores only the token hash", async () => {
    const token = randomUUID();
    const result = await confirmBinding({
      classCode: TEST_CODE,
      studentId: adiId,
      tokenHash: hash(token),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.student).toEqual({
      displayName: "Bind Kid A",
      avatar: "cat",
      photoUrl: null,
    });

    // DB row: ACTIVE with the hashed token (never the raw token).
    const binding = await repo.deviceBinding.findUnique({
      where: { tokenHash: hash(token) },
    });
    expect(binding).not.toBeNull();
    expect(binding?.studentId).toBe(adiId);
    expect(binding?.status).toBe("ACTIVE");
    expect(binding?.tokenHash).not.toBe(token);

    // Response audit (baseline fix #4): no teacher credential of any kind.
    const raw = JSON.stringify(result.data).toLowerCase();
    expect(raw).not.toContain("password");
    expect(raw).not.toContain("farah");
    expect(raw).not.toContain("token");
    expect(raw).not.toContain("role");
    expect(raw).not.toContain("userid");
  });

  it("rejects wrong teacher password with 401 and creates no binding", async () => {
    const result = await confirmBinding({
      classCode: TEST_CODE,
      studentId: mayaId,
      tokenHash: hash(randomUUID()),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: "WrongPass1!",
    });
    expect(result).toEqual({ ok: false, status: 401, error: "Invalid teacher credentials" });

    const bindings = await repo.deviceBinding.findMany({
      where: { studentId: mayaId },
    });
    expect(bindings).toHaveLength(0);
  });

  it("rejects unknown class code with 404", async () => {
    const result = await confirmBinding({
      classCode: "BAD0000",
      studentId: adiId,
      tokenHash: hash(randomUUID()),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
  });

  it("rejects a student from another class with 404 (cross-class guard)", async () => {
    const result = await confirmBinding({
      classCode: TEST_CODE, // this student is in OTHER_CODE's class, not TEST_CODE
      studentId: raviId,
      tokenHash: hash(randomUUID()),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
  });
});

describe("T3.6: second-instance rejection", () => {
  it("rejects a second device binding the same student with 409 and teacher-contact wording", async () => {
    const first = await confirmBinding({
      classCode: TEST_CODE,
      studentId: adiId,
      tokenHash: hash(randomUUID()),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    expect(first.ok).toBe(true);

    const second = await confirmBinding({
      classCode: TEST_CODE,
      studentId: adiId,
      tokenHash: hash(randomUUID()), // different device
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.status).toBe(409);
      expect(second.error).toContain("contact your teacher");
    }
  });

  it("rejects the same device binding a second student while active (409)", async () => {
    const deviceToken = randomUUID();
    const first = await confirmBinding({
      classCode: TEST_CODE,
      studentId: adiId,
      tokenHash: hash(deviceToken),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    expect(first.ok).toBe(true);

    const second = await confirmBinding({
      classCode: TEST_CODE,
      studentId: mayaId,
      tokenHash: hash(deviceToken), // same device, another student
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.status).toBe(409);
  });
});

describe("T3.3: session resolution and unbind invalidation", () => {
  it("resolves an active binding to student identity and updates lastSeenAt", async () => {
    const token = randomUUID();
    await confirmBinding({
      classCode: TEST_CODE,
      studentId: adiId,
      tokenHash: hash(token),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });

    const resolved = await resolveStudentSession(hash(token));
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;
    expect(resolved.data.studentId).toBe(adiId);
    expect(resolved.data.student).toEqual({
      displayName: "Bind Kid A",
      avatar: "cat",
      photoUrl: null,
    });

    const binding = await repo.deviceBinding.findUnique({
      where: { tokenHash: hash(token) },
    });
    expect(binding?.lastSeenAt).not.toBeNull();
  });

  it("returns 401 for an unknown token", async () => {
    const resolved = await resolveStudentSession(hash(randomUUID()));
    expect(resolved).toEqual({ ok: false, status: 401, error: "Device is not bound" });
  });

  it("returns 401 after unbind — old token is invalidated server-side immediately", async () => {
    const token = randomUUID();
    await confirmBinding({
      classCode: TEST_CODE,
      studentId: adiId,
      tokenHash: hash(token),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    expect((await resolveStudentSession(hash(token))).ok).toBe(true);

    // Teacher-side unbind (either mode) — mirrors the M8 unbind service.
    // updateMany wraps in a transaction (unsupported in HTTP mode); single
    // row update by unique key instead.
    await repo.deviceBinding.update({
      where: { tokenHash: hash(token) },
      data: { status: "UNBOUND", unboundAt: new Date() },
    });

    const after = await resolveStudentSession(hash(token));
    expect(after.ok).toBe(false);
    if (!after.ok) expect(after.status).toBe(401);
  });

  it("allows the same device token to rebind after unbind (row reuse)", async () => {
    const token = randomUUID();
    await confirmBinding({
      classCode: TEST_CODE,
      studentId: adiId,
      tokenHash: hash(token),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    await repo.deviceBinding.update({
      where: { tokenHash: hash(token) },
      data: { status: "UNBOUND", unboundAt: new Date() },
    });

    const rebind = await confirmBinding({
      classCode: TEST_CODE,
      studentId: mayaId, // may rebind to a different student on same device
      tokenHash: hash(token),
      teacherEmail: TEACHER_OK.email,
      teacherPassword: TEACHER_OK.password,
    });
    expect(rebind.ok).toBe(true);

    const resolved = await resolveStudentSession(hash(token));
    expect(resolved.ok).toBe(true);
    if (resolved.ok) expect(resolved.data.studentId).toBe(mayaId);

    // Row reuse: still exactly one row for this token hash.
    const rows = await repo.deviceBinding.findMany({
      where: { tokenHash: hash(token) },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("ACTIVE");
    expect(rows[0].unboundAt).toBeNull();
  });
});
