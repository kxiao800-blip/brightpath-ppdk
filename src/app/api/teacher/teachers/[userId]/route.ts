import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { resetPassword } from "@/lib/services/teachers";

/**
 * PATCH /api/teacher/teachers/[userId] (T2.4, PRD F11) — admin only:
 * reset a staff password. The new bcrypt hash replaces the old one, so the
 * previous password is invalid immediately.
 */

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ userId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const role = staffRole(auth);
  if (!role) return forbidden();

  const body = await readJson<{ newPassword?: string }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { userId } = await params;
  return toResponse(await resetPassword(role, userId, body.newPassword));
}
