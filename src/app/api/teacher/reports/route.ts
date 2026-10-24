import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { toResponse } from "@/lib/api-helpers";
import { staffActor } from "@/lib/services/class-access";
import { getClassReport } from "@/lib/services/reports";

/**
 * /api/teacher/reports?classId=... (T8.2):
 * class overview with three-layer colour levels and no unsynced counts.
 * Teachers may only read classes assigned to them.
 */

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const classId = new URL(req.url).searchParams.get("classId") ?? undefined;
  return toResponse(await getClassReport(actor, classId));
}
