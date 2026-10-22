import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { unbindStudentDevice, type UnbindInput } from "@/lib/services/unbind";

/**
 * /api/teacher/bindings/unbind (T8.3):
 * SAFE  — guided unbind, loss warning required when sync is skipped
 * FORCE — teacher password re-entry + irreversible warning, immediate effect
 */

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();
  const staffUserId = auth.role === "student" ? "" : auth.userId;

  const body = await readJson<UnbindInput>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  return toResponse(await unbindStudentDevice(body, staffUserId));
}
