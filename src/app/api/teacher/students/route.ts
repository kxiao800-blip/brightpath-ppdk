import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { staffActor } from "@/lib/services/class-access";
import { createStudent, listStudents } from "@/lib/services/students";

/**
 * /api/teacher/students (T2.3, PRD F9):
 *  GET  ?classId= — roster of a class (displayName + preset avatar only)
 *  POST          — create a student profile in a class
 * Teachers may only touch classes assigned to them; admins may touch all
 * (F11 role split). Data minimization: no other personal fields exist.
 */

export async function GET(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const classId = new URL(req.url).searchParams.get("classId") ?? undefined;
  return toResponse(await listStudents(actor, classId));
}

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const body = await readJson<{
    classId?: string;
    displayName?: string;
    avatar?: string;
    photoUrl?: string | null;
  }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await createStudent(
    actor,
    body.classId,
    body.displayName,
    body.avatar,
    body.photoUrl,
  );
  if (result.ok) {
    return Response.json(result.data, { status: 201 });
  }
  return toResponse(result);
}
