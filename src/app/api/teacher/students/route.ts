import { authenticate, forbidden, hasRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { createStudent, listStudents } from "@/lib/services/students";

/**
 * /api/teacher/students (T2.3, PRD F9):
 *  GET  ?classId= — roster of a class (displayName + preset avatar only)
 *  POST          — create a student profile in a class
 * Teacher and admin both manage student profiles (data minimization: no
 * other personal fields exist).
 */

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!hasRole(auth, "teacher", "admin")) return forbidden();

  const classId = new URL(req.url).searchParams.get("classId") ?? undefined;
  return toResponse(await listStudents(classId));
}

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!hasRole(auth, "teacher", "admin")) return forbidden();

  const body = await readJson<{
    classId?: string;
    displayName?: string;
    avatar?: string;
  }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await createStudent(body.classId, body.displayName, body.avatar);
  if (result.ok) {
    return Response.json(result.data, { status: 201 });
  }
  return toResponse(result);
}
