import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { staffActor } from "@/lib/services/class-access";
import { assignClassTeacher } from "@/lib/services/classes";

/**
 * /api/teacher/classes/[classId] (F11):
 *  PATCH — assign or clear the class teacher (admin only).
 * Teachers get 403; class ownership scoping lives in the service.
 */

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ classId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const body = await readJson<{ teacherId?: string | null }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { classId } = await params;
  return toResponse(await assignClassTeacher(actor, classId, body.teacherId));
}
