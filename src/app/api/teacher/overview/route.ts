import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { staffActor } from "@/lib/services/class-access";
import { prisma } from "@/lib/db";

/**
 * GET /api/teacher/overview — the counts the dashboard home shows at a glance
 * (T2.1). Admins see the whole centre; teachers see their own classes, children
 * and practice runs only. Student tokens get 403.
 */
export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const ownedClasses =
    actor.role === "admin"
      ? null
      : await prisma.class.findMany({
          where: { teacherId: actor.userId },
          select: { id: true },
        });
  const classIds = ownedClasses?.map((klass) => klass.id) ?? null;
  const studentFilter = classIds ? { classId: { in: classIds } } : {};

  const [classes, students, activities, assignments, results] = await Promise.all([
    classIds ? Promise.resolve(classIds.length) : prisma.class.count(),
    prisma.student.count({ where: { deletedAt: null, ...studentFilter } }),
    prisma.activity.count({ where: { deletedAt: null } }),
    prisma.assignment.count({
      where: classIds ? { student: { classId: { in: classIds } } } : {},
    }),
    prisma.activityResult.count({
      where: classIds
        ? { assignment: { student: { classId: { in: classIds } } } }
        : {},
    }),
  ]);

  return Response.json({ classes, students, activities, assignments, results });
}
