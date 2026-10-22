import { readJson, toResponse } from "@/lib/api-helpers";
import { authenticate, forbidden, unauthorized } from "@/lib/rbac";
import { submitActivityResult, type SubmitActivityResultInput } from "@/lib/services/results";

/**
 * POST /api/student/results — upload one completed practice run (PRD F5/F9).
 * The body carries the client-generated UUID so retries are idempotent, and
 * the response returns the authoritative stars from the server.
 */
export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (auth.role !== "student") return forbidden("Student session required");

  const body = await readJson<SubmitActivityResultInput>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  return toResponse(await submitActivityResult(auth.studentId, auth.bindingId, body));
}
