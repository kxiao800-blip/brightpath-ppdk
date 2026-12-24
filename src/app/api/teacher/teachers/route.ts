import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { createTeacher, listTeachers } from "@/lib/services/teachers";

/**
 * /api/teacher/teachers (T2.4, PRD F11) — admin only:
 *  GET  — list staff accounts
 *  POST — create a teacher account
 * Teachers calling these endpoints get 403 at the service boundary.
 */

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const role = staffRole(auth);
  if (!role) return forbidden();
  return toResponse(await listTeachers(role));
}

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const role = staffRole(auth);
  if (!role) return forbidden();

  const body = await readJson<{
    name?: string;
    email?: string;
    staffId?: string | null;
    password?: string;
    photoUrl?: string | null;
  }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await createTeacher(role, body);
  if (result.ok) {
    return Response.json(result.data, { status: 201 });
  }
  return toResponse(result);
}
