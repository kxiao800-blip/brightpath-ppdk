import { repo } from "@/lib/repositories";

/**
 * Class ownership (F11 role split, 2026-10-25).
 *
 * Admins create classes and assign each class to one teacher. Teachers only
 * see and manage their own classes; every class-scoped API enforces the same
 * rule so a teacher cannot reach another class by typing its URL or id.
 */

export interface StaffActor {
  role: "teacher" | "admin";
  userId: string;
}

/** Build the actor passed to services from verified staff claims. */
export function staffActor(auth: {
  role: "teacher" | "admin" | "student";
  userId?: string;
}): StaffActor | null {
  if (auth.role === "student" || !auth.userId) return null;
  return { role: auth.role, userId: auth.userId };
}

/**
 * True when this actor may read or change the class.
 *
 * A class id that does not exist returns true so the caller can answer 404:
 * there is no ownership to violate and no data to leak. Only an existing
 * class owned by someone else yields 403.
 */
export async function canAccessClass(
  actor: StaffActor,
  classId: string | undefined,
): Promise<boolean> {
  if (actor.role === "admin") return Boolean(classId);
  const id = classId?.trim();
  if (!id) return false;
  const klass = await repo.learningClass.findUnique({
    where: { id },
    select: { teacherId: true },
  });
  if (!klass) return true;
  return klass.teacherId === actor.userId;
}

/**
 * True when this actor may read or change the student (via their class).
 * A missing student returns true for the same 404/403 split as above.
 */
export async function canAccessStudent(
  actor: StaffActor,
  studentId: string | undefined,
): Promise<boolean> {
  if (actor.role === "admin") return Boolean(studentId);
  const id = studentId?.trim();
  if (!id) return false;
  const student = await repo.student.findUnique({
    where: { id },
    select: { class: { select: { teacherId: true } } },
  });
  if (!student) return true;
  return student.class.teacherId === actor.userId;
}

/** Class ids a teacher may touch; `null` means every class (admin). */
export async function visibleClassIds(actor: StaffActor): Promise<string[] | null> {
  if (actor.role === "admin") return null;
  const classes = await repo.learningClass.findMany({
    where: { teacherId: actor.userId },
    select: { id: true },
  });
  return classes.map((klass) => klass.id);
}
