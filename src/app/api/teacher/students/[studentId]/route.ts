import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { staffActor } from "@/lib/services/class-access";
import { deleteStudent, updateStudent } from "@/lib/services/students";

/**
 * /api/teacher/students/[studentId] (T2.3, PRD F9):
 *  PATCH  — update display name and/or preset avatar
 *  DELETE — soft delete: roster removal + unbind device, history kept
 * Teachers may only change students in classes assigned to them.
 */

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ studentId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const body = await readJson<{
    displayName?: string;
    avatar?: string;
    photoUrl?: string | null;
  }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { studentId } = await params;
  return toResponse(
    await updateStudent(actor, studentId, body.displayName, body.avatar, body.photoUrl),
  );
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ studentId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const { studentId } = await params;
  return toResponse(await deleteStudent(actor, studentId));
}
