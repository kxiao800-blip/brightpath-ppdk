import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { listContentLibrary } from "@/lib/services/assignments";
import { createActivity, type ContentInput } from "@/lib/services/content";

/**
 * /api/teacher/activities (T8.1/T8.4):
 *  GET  — content library (preset + teacher-created, not soft-deleted)
 *  POST — create teacher content, revision 1
 */

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();
  return toResponse(await listContentLibrary());
}

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();

  const body = await readJson<ContentInput>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await createActivity(body);
  if (result.ok) {
    return Response.json(result.data, { status: 201 });
  }
  return toResponse(result);
}
