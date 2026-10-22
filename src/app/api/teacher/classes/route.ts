import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { createClass, listClasses } from "@/lib/services/classes";

/**
 * /api/teacher/classes (T2.2, PRD F11):
 *  GET  — list classes (teacher + admin)
 *  POST — create a class (admin only; teacher -> 403)
 * The staff JWT is required (student tokens get 403 at the role gate).
 */

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();
  return toResponse(await listClasses());
}

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const role = staffRole(auth);
  if (!role) return forbidden();

  const body = await readJson<{ name?: string }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await createClass(role, body.name);
  if (result.ok) {
    return Response.json(result.data, { status: 201 });
  }
  return toResponse(result);
}
