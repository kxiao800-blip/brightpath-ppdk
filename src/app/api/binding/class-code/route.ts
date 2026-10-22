import { listClassStudents } from "@/lib/services/binding";
import { readJson, toResponse } from "@/lib/api-helpers";

/**
 * POST /api/binding/class-code — step 1 of the binding flow (PRD F1):
 * validate the class code and return the class student avatar wall.
 * Student fields are minimized (id, displayName, avatar, bound flag).
 */
export async function POST(req: Request): Promise<Response> {
  const body = await readJson<{ classCode?: string }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const result = await listClassStudents(body.classCode);
  return toResponse(result);
}
