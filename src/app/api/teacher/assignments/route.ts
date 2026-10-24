import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { readJson, toResponse } from "@/lib/api-helpers";
import { staffActor } from "@/lib/services/class-access";
import { assignActivity } from "@/lib/services/assignments";

/**
 * /api/teacher/assignments (T8.1):
 *  POST — assign one activity to many students with a difficulty level.
 *         Re-assigning the same pair only updates the difficulty (idempotent).
 */

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  const actor = staffActor(auth);
  if (!actor) return forbidden();

  const body = await readJson<{
    activityId?: string;
    studentIds?: string[];
    difficulty?: string;
  }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await assignActivity(body, actor);
  if (result.ok) {
    return Response.json(result.data, { status: 201 });
  }
  return toResponse(result);
}
