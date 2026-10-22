import { confirmBinding } from "@/lib/services/binding";
import { readJson, sha256Hex, toResponse } from "@/lib/api-helpers";

/**
 * POST /api/binding/confirm — step 2 of the binding flow (PRD F1, T3.2/T3.6):
 * teacher one-shot credential verification + binding creation.
 *
 * The teacher email/password is used only for this single confirmation:
 * no teacher session is created and no teacher credential is returned.
 * A student who already has an ACTIVE binding is rejected with 409.
 */
export async function POST(req: Request): Promise<Response> {
  const body = await readJson<{
    classCode?: string;
    studentId?: string;
    deviceToken?: string;
    teacherEmail?: string;
    teacherPassword?: string;
  }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await confirmBinding({
    classCode: body.classCode,
    studentId: body.studentId,
    tokenHash: body.deviceToken ? sha256Hex(body.deviceToken) : undefined,
    teacherEmail: body.teacherEmail,
    teacherPassword: body.teacherPassword,
  });
  return toResponse(result);
}
