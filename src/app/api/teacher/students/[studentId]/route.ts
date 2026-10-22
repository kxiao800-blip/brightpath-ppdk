import { authenticate, forbidden, hasRole, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { deleteStudent, updateStudent } from "@/lib/services/students";

/**
 * /api/teacher/students/[studentId] (T2.3, PRD F9):
 *  PATCH  — update display name and/or preset avatar
 *  DELETE — soft delete: roster removal + unbind device, history kept
 */

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ studentId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!hasRole(auth, "teacher", "admin")) return forbidden();

  const body = await readJson<{ displayName?: string; avatar?: string }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { studentId } = await params;
  return toResponse(await updateStudent(studentId, body.displayName, body.avatar));
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ studentId: string }> },
): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!hasRole(auth, "teacher", "admin")) return forbidden();

  const { studentId } = await params;
  return toResponse(await deleteStudent(studentId));
}
