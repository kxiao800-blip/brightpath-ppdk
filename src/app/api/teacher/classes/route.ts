import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { staffActor } from "@/lib/services/class-access";
import { createClass, listClasses } from "@/lib/services/classes";

/**
 * /api/teacher/classes (T2.2, PRD F11):
 *  GET  — list classes (admins: all; teachers: only classes assigned to them)
 *  POST — create a class and assign its teacher (admin only; teacher -> 403)
 * The staff JWT is required (student tokens get 403 at the role gate).
 */

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();
  return toResponse(await listClasses(actor));
}

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const body = await readJson<{ name?: string; teacherId?: string | null }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await createClass(actor, body.name, body.teacherId);
  if (result.ok) {
    return Response.json(result.data, { status: 201 });
  }
  return toResponse(result);
}
