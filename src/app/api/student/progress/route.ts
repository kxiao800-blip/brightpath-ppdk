import { toResponse } from "@/lib/api-helpers";
import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { getStudentProgress } from "@/lib/services/activities";

/**
 * GET /api/student/progress — "My stars" totals and per-activity badges
 * (T5.4, PRD F6). Student session only.
 */
export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (auth.role !== "student") return forbidden("Student session required");

  return toResponse(await getStudentProgress(auth.studentId));
}
