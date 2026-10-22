import { resolveStudentSession } from "@/lib/services/binding";
import { readJson, sha256Hex, toResponse } from "@/lib/api-helpers";
import { signStudentSession, STUDENT_SESSION_TTL_SECONDS } from "@/lib/jwt";

/**
 * POST /api/session/resolve — T3.3: exchange the deviceToken for a
 * short-lived student session JWT. An unbound (either mode) or unknown
 * token resolves to 401 — unbind takes effect server-side immediately.
 */
export async function POST(req: Request): Promise<Response> {
  const body = await readJson<{ deviceToken?: string }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await resolveStudentSession(
    body.deviceToken ? sha256Hex(body.deviceToken) : undefined,
  );
  if (!result.ok) {
    return toResponse(result);
  }

  const { bindingId, studentId, student } = result.data;
  const token = await signStudentSession({ studentId, bindingId });
  return Response.json({
    token,
    expiresAt: Date.now() + STUDENT_SESSION_TTL_SECONDS * 1000,
    student,
  });
}
