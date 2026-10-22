import { toResponse } from "@/lib/api-helpers";
import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { listStudentActivities } from "@/lib/services/activities";

/**
 * GET /api/student/activities — the signed-in student's activity queue
 * (T4.3). Student session only: staff tokens get 403, no/invalid token 401.
 */
export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (auth.role !== "student") return forbidden("Student session required");

  return toResponse(await listStudentActivities(auth.studentId));
}
