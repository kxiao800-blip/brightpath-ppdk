import { prisma } from "@/lib/db";
import { isUniqueViolation, type ServiceResult } from "@/lib/services/binding";
import type { StaffActor } from "@/lib/services/class-access";

/**
 * Class management service (T2.2, PRD F11): list classes and create a class
 * with a system-generated unique class code.
 *
 * Only admins may create classes or assign a class teacher (teachers get
 * 403). Teachers only see the classes assigned to them. The class code is the
 * entry ticket to the binding flow (PRD F1) — 6 characters from a
 * confusion-safe alphabet (no I/O/0/1), retried on collision because the Neon
 * HTTP driver forbids upserts (find-then-create everywhere).
 */

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 5;
const MAX_NAME_LENGTH = 60;

export interface ClassSummary {
  id: string;
  name: string;
  classCode: string;
  studentCount: number;
  teacher: { id: string; name: string } | null;
}

interface ClassWithCount {
  id: string;
  name: string;
  classCode: string;
  teacher: { id: string; name: string } | null;
  _count: { students: number };
}

function toSummary(klass: ClassWithCount): ClassSummary {
  return {
    id: klass.id,
    name: klass.name,
    classCode: klass.classCode,
    studentCount: klass._count.students,
    teacher: klass.teacher,
  };
}

function generateClassCode(): string {
  let code = "";
  const random = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[random[i] % CODE_ALPHABET.length];
  }
  return code;
}

/** Resolve a teacher-role account for assignment; null when unusable. */
async function findTeacher(teacherId: string) {
  return prisma.user.findFirst({
    where: { id: teacherId, role: "TEACHER" },
    select: { id: true, name: true },
  });
}

/** List classes: admins see all; teachers see the classes they own. */
export async function listClasses(
  actor: StaffActor,
): Promise<ServiceResult<ClassSummary[]>> {
  const classes = await prisma.class.findMany({
    where: actor.role === "admin" ? {} : { teacherId: actor.userId },
    orderBy: { createdAt: "desc" },
    include: {
      teacher: { select: { id: true, name: true } },
      _count: { select: { students: true } },
    },
  });
  return { ok: true, data: classes.map(toSummary) };
}

/** Create a class with a system-generated unique code (admin only). */
export async function createClass(
  actor: StaffActor,
  name: string | undefined,
  teacherId?: string | null,
): Promise<ServiceResult<ClassSummary>> {
  if (actor.role !== "admin") {
    return { ok: false, status: 403, error: "Only admins can create classes" };
  }
  const trimmed = name?.trim();
  if (!trimmed || trimmed.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Class name is required (max ${MAX_NAME_LENGTH} characters)`,
    };
  }

  const assignedTeacherId = teacherId?.trim() || null;
  const teacher = assignedTeacherId ? await findTeacher(assignedTeacherId) : null;
  if (assignedTeacherId && !teacher) {
    return { ok: false, status: 400, error: "Choose a valid teacher account" };
  }

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const classCode = generateClassCode();
    const existing = await prisma.class.findUnique({ where: { classCode } });
    if (existing) continue;
    try {
      // No `include` here: relation reads after create would run inside a
      // transaction, which the Neon HTTP driver does not support. A brand-new
      // class always has zero students, and the teacher was resolved above.
      const created = await prisma.class.create({
        data: { name: trimmed, classCode, teacherId: assignedTeacherId },
      });
      return {
        ok: true,
        data: {
          id: created.id,
          name: created.name,
          classCode: created.classCode,
          studentCount: 0,
          teacher,
        },
      };
    } catch (error) {
      if (isUniqueViolation(error)) continue; // collision race -> new code
      throw error;
    }
  }
  return {
    ok: false,
    status: 500,
    error: "Could not generate a unique class code, please retry",
  };
}

/** Assign (or clear) the owning teacher of a class (admin only). */
export async function assignClassTeacher(
  actor: StaffActor,
  classId: string | undefined,
  teacherId: string | null | undefined,
): Promise<ServiceResult<ClassSummary>> {
  if (actor.role !== "admin") {
    return { ok: false, status: 403, error: "Only admins can assign class teachers" };
  }
  const id = classId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "classId is required" };
  }

  const nextTeacherId = teacherId?.trim() || null;
  const teacher = nextTeacherId ? await findTeacher(nextTeacherId) : null;
  if (nextTeacherId && !teacher) {
    return { ok: false, status: 400, error: "Choose a valid teacher account" };
  }

  const klass = await prisma.class.findUnique({ where: { id }, select: { id: true } });
  if (!klass) {
    return { ok: false, status: 404, error: "Class not found" };
  }

  // Plain update + separate reads: `include` on an update would open a
  // transaction, which the Neon HTTP driver does not support.
  const updated = await prisma.class.update({
    where: { id },
    data: { teacherId: nextTeacherId },
  });
  const studentCount = await prisma.student.count({ where: { classId: id } });
  return {
    ok: true,
    data: {
      id: updated.id,
      name: updated.name,
      classCode: updated.classCode,
      studentCount,
      teacher,
    },
  };
}
