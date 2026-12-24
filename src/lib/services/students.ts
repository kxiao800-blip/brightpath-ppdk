import { repo, withTransaction } from "@/lib/repositories";
import { isPresetAvatar } from "@/lib/avatar";
import { isPhotoUrlOrNull } from "@/lib/image-upload";
import type { ServiceResult } from "@/lib/services/binding";
import {
  canAccessClass,
  canAccessStudent,
  type StaffActor,
} from "@/lib/services/class-access";

/**
 * Student profile CRUD (T2.3, PRD F9): display name + preset avatar only —
 * data minimization, no other personal fields.
 *
 * Delete is a SOFT delete: deletedAt is set, active bindings go UNBOUND
 * (device sessions stop resolving immediately), but binding/result/best
 * history rows are never cascaded away — the FK references stay intact
 * (soft reference check).
 */

const MAX_NAME_LENGTH = 40;

export interface StudentProfile {
  id: string;
  displayName: string;
  avatar: string;
  photoUrl: string | null;
  bound: boolean;
}

function validateDisplayName(displayName: string | undefined): string | null {
  const name = displayName?.trim();
  if (!name || name.length > MAX_NAME_LENGTH) return null;
  return name;
}

/** Roster of a class: active (non-deleted) students with device-bound flag. */
export async function listStudents(
  actor: StaffActor,
  classId: string | undefined,
): Promise<ServiceResult<{ className: string; students: StudentProfile[] }>> {
  const id = classId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "classId is required" };
  }
  if (!(await canAccessClass(actor, id))) {
    return { ok: false, status: 403, error: "This class is not assigned to you" };
  }
  const klass = await repo.learningClass.findUnique({ where: { id } });
  if (!klass) {
    return { ok: false, status: 404, error: "Class not found" };
  }

  const students = await repo.student.findMany({
    where: { classId: klass.id, deletedAt: null },
    orderBy: { displayName: "asc" },
    select: { id: true, displayName: true, avatar: true, photoUrl: true },
  });
  const active = await repo.deviceBinding.findMany({
    where: { studentId: { in: students.map((s) => s.id) }, status: "ACTIVE" },
    select: { studentId: true },
  });
  const bound = new Set(active.map((a) => a.studentId));

  return {
    ok: true,
    data: {
      className: klass.name,
      students: students.map((s) => ({ ...s, bound: bound.has(s.id) })),
    },
  };
}

/** Create a student profile in a class (displayName + preset avatar only). */
export async function createStudent(
  actor: StaffActor,
  classId: string | undefined,
  displayName: string | undefined,
  avatar: string | undefined,
  photoUrl?: string | null,
): Promise<ServiceResult<StudentProfile>> {
  const name = validateDisplayName(displayName);
  if (!classId?.trim()) {
    return { ok: false, status: 400, error: "classId is required" };
  }
  if (!(await canAccessClass(actor, classId))) {
    return { ok: false, status: 403, error: "This class is not assigned to you" };
  }
  if (!name) {
    return {
      ok: false,
      status: 400,
      error: `Display name is required (max ${MAX_NAME_LENGTH} characters)`,
    };
  }
  if (!avatar || !isPresetAvatar(avatar)) {
    return { ok: false, status: 400, error: "Avatar must be one of the preset avatars" };
  }
  const photo = photoUrl ?? null;
  if (!isPhotoUrlOrNull(photo)) {
    return { ok: false, status: 400, error: "Photo must be an uploaded picture" };
  }

  const klass = await repo.learningClass.findUnique({ where: { id: classId.trim() } });
  if (!klass) {
    return { ok: false, status: 404, error: "Class not found" };
  }

  const student = await repo.student.create({
    data: { classId: klass.id, displayName: name, avatar, photoUrl: photo },
  });
  return {
    ok: true,
    data: {
      id: student.id,
      displayName: student.displayName,
      avatar: student.avatar,
      photoUrl: student.photoUrl,
      bound: false,
    },
  };
}

/** Update display name and/or avatar (undefined fields keep their value). */
export async function updateStudent(
  actor: StaffActor,
  studentId: string | undefined,
  displayName: string | undefined,
  avatar: string | undefined,
  photoUrl?: string | null,
): Promise<ServiceResult<StudentProfile>> {
  const id = studentId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "studentId is required" };
  }
  if (!(await canAccessStudent(actor, id))) {
    return { ok: false, status: 403, error: "This student is not in your class" };
  }
  const data: { displayName?: string; avatar?: string; photoUrl?: string | null } = {};
  if (displayName !== undefined) {
    const name = validateDisplayName(displayName);
    if (!name) {
      return {
        ok: false,
        status: 400,
        error: `Display name is required (max ${MAX_NAME_LENGTH} characters)`,
      };
    }
    data.displayName = name;
  }
  if (avatar !== undefined) {
    if (!isPresetAvatar(avatar)) {
      return { ok: false, status: 400, error: "Avatar must be one of the preset avatars" };
    }
    data.avatar = avatar;
  }
  if (photoUrl !== undefined) {
    if (!isPhotoUrlOrNull(photoUrl)) {
      return { ok: false, status: 400, error: "Photo must be an uploaded picture" };
    }
    data.photoUrl = photoUrl;
  }
  if (Object.keys(data).length === 0) {
    return { ok: false, status: 400, error: "Nothing to update" };
  }

  const student = await repo.student.findFirst({
    where: { id, deletedAt: null },
  });
  if (!student) {
    return { ok: false, status: 404, error: "Student not found" };
  }

  const updated = await repo.student.update({
    where: { id: student.id },
    data,
  });
  const active = await repo.deviceBinding.findFirst({
    where: { studentId: student.id, status: "ACTIVE" },
    select: { id: true },
  });
  return {
    ok: true,
    data: {
      id: updated.id,
      displayName: updated.displayName,
      avatar: updated.avatar,
      photoUrl: updated.photoUrl,
      bound: active !== null,
    },
  };
}

/**
 * Soft-delete a student (T2.3 acceptance): profile disappears from rosters,
 * active bindings become UNBOUND so the device session dies immediately, and
 * all history rows (bindings, results, bests) are kept — no cascade.
 */
export async function deleteStudent(
  actor: StaffActor,
  studentId: string | undefined,
): Promise<ServiceResult<{ id: string }>> {
  const id = studentId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "studentId is required" };
  }
  if (!(await canAccessStudent(actor, id))) {
    return { ok: false, status: 403, error: "This student is not in your class" };
  }
  const student = await repo.student.findFirst({
    where: { id, deletedAt: null },
  });
  if (!student) {
    return { ok: false, status: 404, error: "Student not found" };
  }

  const now = new Date();
  await withTransaction(async () => {
    await repo.student.update({ where: { id: student.id }, data: { deletedAt: now } });
    const active = await repo.deviceBinding.findFirst({
      where: { studentId: student.id, status: "ACTIVE" },
    });
    if (active) {
      await repo.deviceBinding.update({
        where: { id: active.id },
        data: { status: "UNBOUND", unboundAt: now },
      });
    }
  });

  return { ok: true, data: { id: student.id } };
}
