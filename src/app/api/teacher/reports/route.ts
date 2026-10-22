import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { toResponse } from "@/lib/api-helpers";
import { getClassReport } from "@/lib/services/reports";

/**
 * /api/teacher/reports?classId=... (T8.2):
 * class overview with three-layer colour levels and no unsynced counts.
 */

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();

  const classId = new URL(req.url).searchParams.get("classId") ?? undefined;
  return toResponse(await getClassReport(classId));
}
