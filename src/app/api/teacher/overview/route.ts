import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { prisma } from "@/lib/db";

/**
 * GET /api/teacher/overview — the counts the dashboard home shows at a glance
 * (T2.1). Any signed-in teacher or admin may read them; student tokens get 403.
 */
export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();

  const [classes, students, activities, assignments, results] = await Promise.all([
    prisma.class.count(),
    prisma.student.count({ where: { deletedAt: null } }),
    prisma.activity.count({ where: { deletedAt: null } }),
    prisma.assignment.count(),
    prisma.activityResult.count(),
  ]);

  return Response.json({ classes, students, activities, assignments, results });
}
