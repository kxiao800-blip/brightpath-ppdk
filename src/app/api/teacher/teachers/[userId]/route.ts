import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { resetPassword, updateTeacherPhoto } from "@/lib/services/teachers";

/**
 * PATCH /api/teacher/teachers/[userId] (T2.4, PRD F11) — admin only:
 * reset a staff password, or set/clear the staff portrait photo. A password
 * reset replaces the old bcrypt hash, so the previous password is invalid
 * immediately.
 */

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ userId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const role = staffRole(auth);
  if (!role) return forbidden();

  const body = await readJson<{ newPassword?: string; photoUrl?: string | null }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { userId } = await params;
  if ("photoUrl" in body) {
    return toResponse(await updateTeacherPhoto(role, userId, body.photoUrl));
  }
  return toResponse(await resetPassword(role, userId, body.newPassword));
}
