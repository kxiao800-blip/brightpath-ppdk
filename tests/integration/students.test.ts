import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { prisma } from "@/lib/db";
import { loginStaff } from "@/lib/services/auth";
import { listClassStudents, resolveStudentSession } from "@/lib/services/binding";
import {
  createStudent,
  deleteStudent,
  listStudents,
  updateStudent,
} from "@/lib/services/students";

/**
 * T2.3 integration: student profile CRUD over the real database.
 * Data minimization (displayName + preset avatar only) and the soft-delete
 * acceptance: removing a student keeps binding history rows (no cascade) and
 * kills the device session immediately.
 */

const TEACHER = { email: "farah@brightpath.test", password: "Test1234!" };

let classId = "";
let teacherToken = "";

beforeAll(async () => {
  const klass = await prisma.class.create({
    data: { name: "T23 Test Class", classCode: `T${randomUUID().slice(0, 5).toUpperCase()}` },
  });
  classId = klass.id;
  const login = await loginStaff(TEACHER.email, TEACHER.password);
  if (!login.ok) throw new Error("teacher login failed in test setup");
  teacherToken = login.data.token;
});

afterAll(async () => {
  // Hard cleanup for test data only (history-preservation is asserted in the
  // delete test itself; here we just leave the shared seed DB untouched).
  const testStudents = await prisma.student.findMany({
    where: { classId },
    select: { id: true },
  });
  const ids = testStudents.map((s) => s.id);
  await prisma.deviceBinding.deleteMany({ where: { studentId: { in: ids } } });
  await prisma.student.deleteMany({ where: { id: { in: ids } } });
  await prisma.class.deleteMany({ where: { id: classId } });
  await prisma.$disconnect();
});

describe("create + roster", () => {
  it("creates a student with only displayName+avatar and lists them in the roster", async () => {
    const created = await createStudent(classId, "  Mira  ", "owl");
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.data.displayName).toBe("Mira");
    expect(created.data.avatar).toBe("owl");
    // data minimization: no other personal fields in the API shape
    expect(Object.keys(created.data).sort()).toEqual(["avatar", "bound", "displayName", "id"]);

    const roster = await listStudents(classId);
    expect(roster.ok).toBe(true);
    if (!roster.ok) return;
    expect(roster.data.className).toBe("T23 Test Class");
    const mira = roster.data.students.find((s) => s.displayName === "Mira");
    expect(mira?.avatar).toBe("owl");
    expect(mira?.bound).toBe(false);

    // appears in the binding-flow avatar wall too (same roster semantics)
    const wall = await listClassStudents(
      (await prisma.class.findUniqueOrThrow({ where: { id: classId } })).classCode,
    );
    expect(wall.ok).toBe(true);
    if (wall.ok) {
      expect(wall.data.students.some((s) => s.displayName === "Mira")).toBe(true);
    }
  });

  it("rejects a non-preset avatar with 400", async () => {
    const result = await createStudent(classId, "Hacker", "unicorn");
    expect(result).toMatchObject({
      ok: false,
      status: 400,
      error: expect.stringContaining("preset"),
    });
  });

  it("rejects an empty name with 400 and an unknown class with 404", async () => {
    const badName = await createStudent(classId, "   ", "cat");
    expect(badName.ok).toBe(false);
    if (!badName.ok) expect(badName.status).toBe(400);
    const badClass = await createStudent("ghost-id", "Name", "cat");
    expect(badClass.ok).toBe(false);
    if (!badClass.ok) expect(badClass.status).toBe(404);
  });
});

describe("update", () => {
  it("updates displayName and avatar", async () => {
    const created = await createStudent(classId, "Rano", "cat");
    if (!created.ok) throw new Error("setup create failed");
    const updated = await updateStudent(created.data.id, "Rano Bin", "fox");
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.data.displayName).toBe("Rano Bin");
    expect(updated.data.avatar).toBe("fox");
  });

  it("rejects an unknown student with 404 and empty update with 400", async () => {
    const unknown = await updateStudent("ghost-id", "X", "cat");
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.status).toBe(404);
    const empty = await updateStudent(undefined, undefined, undefined);
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.status).toBe(400);
  });
});

describe("delete (soft reference check)", () => {
  it("hides the student, unbinds the device, and keeps binding history rows", async () => {
    const created = await createStudent(classId, "Temp Kid", "frog");
    if (!created.ok) throw new Error("setup create failed");
    const studentId = created.data.id;

    // simulate an active device binding
    const tokenHash = `sha256-${randomUUID()}`;
    const binding = await prisma.deviceBinding.create({
      data: { studentId, tokenHash },
    });
    expect(await resolveStudentSession(tokenHash)).toMatchObject({ ok: true });

    // delete -> binding row is KEPT but UNBOUND, session no longer resolves
    const deleted = await deleteStudent(studentId);
    expect(deleted.ok).toBe(true);

    const kept = await prisma.deviceBinding.findUnique({ where: { id: binding.id } });
    expect(kept).not.toBeNull();
    expect(kept?.status).toBe("UNBOUND");
    expect(kept?.unboundAt).not.toBeNull();

    const session = await resolveStudentSession(tokenHash);
    expect(session.ok).toBe(false);

    // roster and binding wall exclude the soft-deleted student
    const roster = await listStudents(classId);
    if (!roster.ok) throw new Error("roster failed");
    expect(roster.data.students.some((s) => s.id === studentId)).toBe(false);
    const wall = await listClassStudents(
      (await prisma.class.findUniqueOrThrow({ where: { id: classId } })).classCode,
    );
    if (!wall.ok) throw new Error("wall failed");
    expect(wall.data.students.some((s) => s.id === studentId)).toBe(false);

    // binding to the deleted student is refused (deletedAt filter)
    const again = await deleteStudent(studentId);
    expect(again.ok).toBe(false); // already deleted
    if (!again.ok) expect(again.status).toBe(404);
  });
});
