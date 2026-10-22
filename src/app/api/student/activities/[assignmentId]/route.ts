import { toResponse } from "@/lib/api-helpers";
import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { getStudentActivity } from "@/lib/services/activities";

/**
 * GET /api/student/activities/[assignmentId] — full content for one assigned
 * activity (T4.3). Scoped to the signed-in student: another student's
 * assignment resolves to 404, never leaking content.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ assignmentId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (auth.role !== "student") return forbidden("Student session required");

  const { assignmentId } = await params;
  return toResponse(await getStudentActivity(auth.studentId, assignmentId));
}
