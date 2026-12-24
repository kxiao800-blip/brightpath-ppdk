import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { staffActor, visibleClassIds } from "@/lib/services/class-access";
import { repo } from "@/lib/repositories";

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

  const classIds = await visibleClassIds(actor);
  const studentFilter = classIds ? { classId: { in: classIds } } : {};

  const [classes, students, activities, assignments, results] = await Promise.all([
    classIds ? Promise.resolve(classIds.length) : repo.learningClass.count(),
    repo.student.count({ where: { deletedAt: null, ...studentFilter } }),
    repo.learningActivity.count({ where: { deletedAt: null } }),
    repo.assignment.count({
      where: classIds ? { student: { classId: { in: classIds } } } : {},
    }),
    repo.activityAttempt.count({
      where: classIds
        ? { assignment: { student: { classId: { in: classIds } } } }
        : {},
    }),
  ]);

  return Response.json({ classes, students, activities, assignments, results });
}
