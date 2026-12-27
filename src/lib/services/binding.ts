import { isUniqueViolation, repo } from "@/lib/repositories";
import { verifyStaff } from "@/lib/services/auth";

/**
 * Binding service (PRD F1) — device binding business logic.
 *
 * The unique index DEVICE_BINDING_ACTIVE_UQ is the race-safe backstop: if two
 * devices bind the same student concurrently, the second insert fails with
 * ORA-00001 and maps to 409.
 *
 * Teacher one-shot verification (baseline fix #4): teacher credentials are
 * used ONLY to validate this single binding confirmation. No teacher
 * session is created, no credential/token is returned to the device.
 */

export interface ClassStudentInfo {
  id: string;
  displayName: string;
  avatar: string;
  photoUrl: string | null;
  bound: boolean;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

/** Step 1 of the binding flow: class code -> student avatar wall. */
export async function listClassStudents(
  classCode: string | undefined,
): Promise<
  ServiceResult<{ classId: string; className: string; students: ClassStudentInfo[] }>
> {
  const code = classCode?.trim();
  if (!code) {
    return { ok: false, status: 400, error: "Class code is required" };
  }

  const klass = await repo.learningClass.findFirst({
    where: { classCode: { equals: code, mode: "insensitive" } },
  });
  if (!klass) {
    return { ok: false, status: 404, error: "Class code not found" };
  }

  const students = await repo.student.findMany({
    where: { classId: klass.id, deletedAt: null },
    orderBy: { displayName: "asc" },
    select: { id: true, displayName: true, avatar: true, photoUrl: true },
  });

  const activeBindings = await repo.deviceBinding.findMany({
    where: { studentId: { in: students.map((s) => s.id) }, status: "ACTIVE" },
    select: { studentId: true },
  });
  const boundSet = new Set(activeBindings.map((b) => b.studentId));

  return {
    ok: true,
    data: {
      classId: klass.id,
      className: klass.name,
      students: students.map((s) => ({
        id: s.id,
        displayName: s.displayName,
        avatar: s.avatar,
        photoUrl: s.photoUrl,
        bound: boundSet.has(s.id),
      })),
    },
  };
}

export interface ConfirmBindingInput {
  classCode: string | undefined;
  studentId: string | undefined;
  /** SHA-256 hex of the client deviceToken (server never stores raw token). */
  tokenHash: string | undefined;
  /** Email address or staff ID. */
  teacherEmail: string | undefined;
  teacherPassword: string | undefined;
}

/** Step 2 of the binding flow: teacher-confirmed binding creation (T3.2/T3.6). */
export async function confirmBinding(
  input: ConfirmBindingInput,
): Promise<
  ServiceResult<{ student: { displayName: string; avatar: string; photoUrl: string | null } }>
> {
  const code = input.classCode?.trim();
  const studentId = input.studentId?.trim();
  const tokenHash = input.tokenHash?.trim();

  if (!code || !studentId || !tokenHash || !input.teacherEmail?.trim() || !input.teacherPassword) {
    return { ok: false, status: 400, error: "Missing required fields" };
  }

  const klass = await repo.learningClass.findFirst({
    where: { classCode: { equals: code, mode: "insensitive" } },
  });
  if (!klass) {
    return { ok: false, status: 404, error: "Class code not found" };
  }

  // Student must belong to the given class (prevents cross-class binding);
  // soft-deleted profiles cannot be bound either (T2.3).
  const student = await repo.student.findFirst({
    where: { id: studentId, classId: klass.id, deletedAt: null },
  });
  if (!student) {
    return { ok: false, status: 404, error: "Student not found in this class" };
  }

  // One-shot teacher verification: verify, never persist, never return.
  const staff = await verifyStaff(input.teacherEmail, input.teacherPassword);
  if (!staff) {
    return { ok: false, status: 401, error: "Invalid teacher credentials" };
  }
  if (staff.role !== "ADMIN" && klass.teacherId !== staff.id) {
    return { ok: false, status: 403, error: "Only this child's class teacher or an administrator can confirm." };
  }

  // T3.6: one ACTIVE binding per student — second instance is rejected.
  const activeForStudent = await repo.deviceBinding.findFirst({
    where: { studentId: student.id, status: "ACTIVE" },
  });
  if (activeForStudent) {
    return {
      ok: false,
      status: 409,
      error:
        "This student is already bound to another device. Please contact your teacher.",
    };
  }

  // A device token may have a stale UNBOUND row from a previous binding
  // (tokenHash is globally unique) — reuse that row instead of inserting.
  const existingRow = await repo.deviceBinding.findUnique({
    where: { tokenHash },
  });
  if (existingRow?.status === "ACTIVE") {
    return {
      ok: false,
      status: 409,
      error: "This device is already bound to another student.",
    };
  }

  try {
    if (existingRow) {
      // Rebind same device (possibly to a different student after unbind).
      await repo.deviceBinding.update({
        where: { id: existingRow.id },
        data: {
          studentId: student.id,
          status: "ACTIVE",
          boundAt: new Date(),
          unboundAt: null,
          lastSeenAt: null,
        },
      });
    } else {
      await repo.deviceBinding.create({
        data: { studentId: student.id, tokenHash },
      });
    }
  } catch (error) {
    // Race backstop: concurrent binding to the same student hit the unique
    // index — surface it as the second-instance rejection (T3.6).
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        status: 409,
        error:
          "This student is already bound to another device. Please contact your teacher.",
      };
    }
    throw error;
  }

  // Response carries student info only — no teacher credential of any kind.
  return {
    ok: true,
    data: {
      student: {
        displayName: student.displayName,
        avatar: student.avatar,
        photoUrl: student.photoUrl,
      },
    },
  };
}

/** Session resolution (T3.3): tokenHash -> student identity or 401. */
export async function resolveStudentSession(
  tokenHash: string | undefined,
): Promise<
  ServiceResult<{
    bindingId: string;
    studentId: string;
    student: { displayName: string; avatar: string; photoUrl: string | null };
  }>
> {
  const hash = tokenHash?.trim();
  if (!hash) {
    return { ok: false, status: 401, error: "Device is not bound" };
  }

  const binding = await repo.deviceBinding.findUnique({
    where: { tokenHash: hash },
    include: { student: true },
  });

  // Unbound (both modes) or never-bound tokens resolve to nothing (PRD F9:
  // unbind takes effect server-side immediately).
  if (!binding || binding.status !== "ACTIVE") {
    return { ok: false, status: 401, error: "Device is not bound" };
  }

  await repo.deviceBinding.update({
    where: { id: binding.id },
    data: { lastSeenAt: new Date() },
  });

  return {
    ok: true,
    data: {
      bindingId: binding.id,
      studentId: binding.studentId,
      student: {
        displayName: binding.student.displayName,
        avatar: binding.student.avatar,
        photoUrl: binding.student.photoUrl,
      },
    },
  };
}
