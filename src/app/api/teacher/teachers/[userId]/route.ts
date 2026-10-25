import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import {
  resetPassword,
  updateTeacherPhoto,
  updateTeacherProfile,
} from "@/lib/services/teachers";

/**
 * PATCH /api/teacher/teachers/[userId] (T2.4, PRD F11) — admin only:
 * edit the staff name/email, reset a password, or set/clear the portrait
 * photo. A password reset replaces the old bcrypt hash, so the previous
 * password is invalid immediately.
 */

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ userId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const role = staffRole(auth);
  if (!role) return forbidden();

  const body = await readJson<{
    name?: string;
    email?: string;
    newPassword?: string;
    photoUrl?: string | null;
  }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { userId } = await params;
  if ("photoUrl" in body) {
    return toResponse(await updateTeacherPhoto(role, userId, body.photoUrl));
  }
  if ("newPassword" in body) {
    return toResponse(await resetPassword(role, userId, body.newPassword));
  }
  return toResponse(
    await updateTeacherProfile(role, userId, { name: body.name, email: body.email }),
  );
}
