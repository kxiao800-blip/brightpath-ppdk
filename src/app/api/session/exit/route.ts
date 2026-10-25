import { readJson, toResponse } from "@/lib/api-helpers";
import { exitStudentDevice } from "@/lib/services/device-exit";

/**
 * POST /api/session/exit — child-device sign out.
 * The tablet sends its deviceToken plus a teacher's email/password; on
 * success the binding is released and the child starts over with the class
 * code. Nothing else (stars, results, history) is deleted.
 */
export async function POST(req: Request): Promise<Response> {
  const body = await readJson<{
    deviceToken?: string;
    email?: string;
    password?: string;
  }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  return toResponse(await exitStudentDevice(body));
}
