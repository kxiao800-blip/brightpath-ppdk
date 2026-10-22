import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { toResponse } from "@/lib/api-helpers";
import { getStudentReport } from "@/lib/services/reports";

/**
 * /api/teacher/reports/[studentId] (T8.2/T8.5):
 * one student's totals, assignments and append-only history keyed by the
 * answered content revision, with the offline-backfill label preserved.
 */

export async function GET(
  req: Request,
  { params }: { params: Promise<{ studentId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();

  const { studentId } = await params;
  return toResponse(await getStudentReport(studentId));
}
