import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { listClassStudents, resolveStudentSession } from "@/lib/services/binding";
import {
  createStudent,
  deleteStudent,
  listStudents,
  updateStudent,
} from "@/lib/services/students";
import type { StaffActor } from "@/lib/services/class-access";

/**
 * T2.3 integration: student profile CRUD over the real database.
 * Data minimization (displayName + preset avatar only) and the soft-delete
 * acceptance: removing a student keeps binding history rows (no cascade) and
 * kills the device session immediately.
 *
 * Class ownership (2026-10-25): students live in classes, classes belong to
 * one teacher, and a teacher cannot touch another teacher's class.
 */

const TEACHER = { email: "farah@brightpath.test", password: "Test1234!" };

let classId = "";
let otherClassId = "";
let teacher: StaffActor;
const admin: StaffActor = { role: "admin", userId: "admin-test-actor" };

beforeAll(async () => {
  const account = await repo.user.findUniqueOrThrow({
    where: { email: TEACHER.email },
    select: { id: true },
  });
  teacher = { role: "teacher", userId: account.id };

  const klass = await repo.learningClass.create({
    data: {
      name: "T23 Test Class",
      classCode: `T${randomUUID().slice(0, 5).toUpperCase()}`,
      teacherId: teacher.userId,
    },
  });
  classId = klass.id;

  // A class with no teacher: this teacher must not be able to see or change it.
  const other = await repo.learningClass.create({
    data: {
      name: "T23 Other Class",
      classCode: `O${randomUUID().slice(0, 5).toUpperCase()}`,
    },
  });
  otherClassId = other.id;
});

afterAll(async () => {
  // Hard cleanup for test data only (history-preservation is asserted in the
  // delete test itself; here we just leave the shared seed DB untouched).
  const testStudents = await repo.student.findMany({
    where: { classId: { in: [classId, otherClassId] } },
    select: { id: true },
  });
  const ids = testStudents.map((s) => s.id);
  await repo.deviceBinding.deleteMany({ where: { studentId: { in: ids } } });
  await repo.student.deleteMany({ where: { id: { in: ids } } });
  await repo.learningClass.deleteMany({ where: { id: { in: [classId, otherClassId] } } });
  await closeDatabase();
});

describe("create + roster", () => {
  it("creates a student with only displayName+avatar and lists them in the roster", async () => {
    const created = await createStudent(teacher, classId, "  Mira  ", "owl");
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.data.displayName).toBe("Mira");
    expect(created.data.avatar).toBe("owl");
    // data minimization: no other personal fields in the API shape
    expect(Object.keys(created.data).sort()).toEqual([
      "avatar",
      "bound",
      "displayName",
      "id",
      "photoUrl",
    ]);
    expect(created.data.photoUrl).toBeNull();

    const roster = await listStudents(teacher, classId);
    expect(roster.ok).toBe(true);
    if (!roster.ok) return;
    expect(roster.data.className).toBe("T23 Test Class");
    const mira = roster.data.students.find((s) => s.displayName === "Mira");
    expect(mira?.avatar).toBe("owl");
    expect(mira?.bound).toBe(false);

    // appears in the binding-flow avatar wall too (same roster semantics)
    const wall = await listClassStudents(
      (await repo.learningClass.findUniqueOrThrow({ where: { id: classId } })).classCode,
    );
    expect(wall.ok).toBe(true);
    if (wall.ok) {
      expect(wall.data.students.some((s) => s.displayName === "Mira")).toBe(true);
    }
  });

  it("rejects a non-preset avatar with 400", async () => {
    const result = await createStudent(teacher, classId, "Hacker", "unicorn");
    expect(result).toMatchObject({
      ok: false,
      status: 400,
      error: expect.stringContaining("preset"),
    });
  });

  it("rejects an empty name with 400 and an unknown class with 404", async () => {
    const badName = await createStudent(teacher, classId, "   ", "cat");
    expect(badName.ok).toBe(false);
    if (!badName.ok) expect(badName.status).toBe(400);
    // existence checks are admin-visible; a teacher is stopped earlier by scoping
    const badClass = await createStudent(admin, "ghost-id", "Name", "cat");
    expect(badClass.ok).toBe(false);
    if (!badClass.ok) expect(badClass.status).toBe(404);
  });
});

describe("class ownership", () => {
  it("stops a teacher from listing or filling a class assigned to nobody", async () => {
    const roster = await listStudents(teacher, otherClassId);
    expect(roster).toMatchObject({ ok: false, status: 403 });

    const created = await createStudent(teacher, otherClassId, "Intruder", "cat");
    expect(created).toMatchObject({ ok: false, status: 403 });

    const studentsHere = await repo.student.count({ where: { classId: otherClassId } });
    expect(studentsHere).toBe(0);
  });

  it("stops a teacher from changing or deleting a student in another class", async () => {
    const stranger = await repo.student.create({
      data: { classId: otherClassId, displayName: "Other Kid", avatar: "cat" },
    });

    const renamed = await updateStudent(teacher, stranger.id, "Hijacked", "fox");
    expect(renamed).toMatchObject({ ok: false, status: 403 });

    const removed = await deleteStudent(teacher, stranger.id);
    expect(removed).toMatchObject({ ok: false, status: 403 });

    const kept = await repo.student.findUniqueOrThrow({ where: { id: stranger.id } });
    expect(kept.displayName).toBe("Other Kid");
    expect(kept.deletedAt).toBeNull();
  });
});

describe("update", () => {
  it("updates displayName and avatar", async () => {
    const created = await createStudent(teacher, classId, "Rano", "cat");
    if (!created.ok) throw new Error("setup create failed");
    const updated = await updateStudent(teacher, created.data.id, "Rano Bin", "fox");
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.data.displayName).toBe("Rano Bin");
    expect(updated.data.avatar).toBe("fox");
  });

  it("sets and clears an uploaded student photo", async () => {
    const created = await createStudent(teacher, classId, "Zara", "cat");
    if (!created.ok) throw new Error("setup create failed");
    const photo = "/media/123e4567-e89b-42d3-a456-426614174000.jpg";

    const withPhoto = await updateStudent(
      teacher,
      created.data.id,
      undefined,
      undefined,
      photo,
    );
    expect(withPhoto.ok).toBe(true);
    if (!withPhoto.ok) return;
    expect(withPhoto.data.photoUrl).toBe(photo);

    const cleared = await updateStudent(teacher, created.data.id, undefined, undefined, null);
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    expect(cleared.data.photoUrl).toBeNull();

    const rejected = await updateStudent(
      teacher,
      created.data.id,
      undefined,
      undefined,
      "https://example.com/not-uploaded.jpg",
    );
    expect(rejected).toMatchObject({ ok: false, status: 400 });
  });

  it("rejects an unknown student with 404 and empty update with 400", async () => {
    const unknown = await updateStudent(admin, "ghost-id", "X", "cat");
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.status).toBe(404);
    const empty = await updateStudent(teacher, undefined, undefined, undefined);
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.status).toBe(400);
  });
});

describe("delete (soft reference check)", () => {
  it("hides the student, unbinds the device, and keeps binding history rows", async () => {
    const created = await createStudent(teacher, classId, "Temp Kid", "frog");
    if (!created.ok) throw new Error("setup create failed");
    const studentId = created.data.id;

    // simulate an active device binding
    const tokenHash = `sha256-${randomUUID()}`;
    const binding = await repo.deviceBinding.create({
      data: { studentId, tokenHash },
    });
    expect(await resolveStudentSession(tokenHash)).toMatchObject({ ok: true });

    // delete -> binding row is KEPT but UNBOUND, session no longer resolves
    const deleted = await deleteStudent(teacher, studentId);
    expect(deleted.ok).toBe(true);

    const kept = await repo.deviceBinding.findUnique({ where: { id: binding.id } });
    expect(kept).not.toBeNull();
    expect(kept?.status).toBe("UNBOUND");
    expect(kept?.unboundAt).not.toBeNull();

    const session = await resolveStudentSession(tokenHash);
    expect(session.ok).toBe(false);

    // roster and binding wall exclude the soft-deleted student
    const roster = await listStudents(teacher, classId);
    if (!roster.ok) throw new Error("roster failed");
    expect(roster.data.students.some((s) => s.id === studentId)).toBe(false);
    const wall = await listClassStudents(
      (await repo.learningClass.findUniqueOrThrow({ where: { id: classId } })).classCode,
    );
    if (!wall.ok) throw new Error("wall failed");
    expect(wall.data.students.some((s) => s.id === studentId)).toBe(false);

    // binding to the deleted student is refused (deletedAt filter)
    const again = await deleteStudent(teacher, studentId);
    expect(again.ok).toBe(false); // already deleted
    if (!again.ok) expect(again.status).toBe(404);
  });
});
