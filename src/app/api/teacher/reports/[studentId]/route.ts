import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { toResponse } from "@/lib/api-helpers";
import { staffActor } from "@/lib/services/class-access";
import { getStudentReport } from "@/lib/services/reports";

/**
 * /api/teacher/reports/[studentId] (T8.2/T8.5):
 * one student's totals, assignments and append-only history keyed by the
 * answered content revision, with the offline-backfill label preserved.
 * Teachers may only read students in classes assigned to them.
 */

export async function GET(
  req: Request,
  { params }: { params: Promise<{ studentId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const { studentId } = await params;
  return toResponse(await getStudentReport(actor, studentId));
}
