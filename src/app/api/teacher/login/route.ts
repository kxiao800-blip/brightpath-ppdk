import { loginStaff } from "@/lib/services/auth";
import { readJson, toResponse } from "@/lib/api-helpers";

/**
 * POST /api/teacher/login — staff login for the adult gate (PRD F2).
 * Wrong credentials -> 401 with no token in the response.
 */
export async function POST(req: Request): Promise<Response> {
  const body = await readJson<{ email?: string; password?: string }>(req);
  if (!body) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const result = await loginStaff(body.email, body.password);
  return toResponse(result);
}
