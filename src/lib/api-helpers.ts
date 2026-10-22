import { createHash } from "node:crypto";
import type { ServiceResult } from "@/lib/services/binding";

/** Parse a JSON object body, or null when malformed / not an object. */
export async function readJson<T extends Record<string, unknown>>(
  req: Request,
): Promise<T | null> {
  try {
    const body: unknown = await req.json();
    if (body !== null && typeof body === "object") {
      return body as T;
    }
    return null;
  } catch {
    return null;
  }
}

/** Server-side token hashing: the raw deviceToken never reaches the DB. */
export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

/** Map a service result onto the HTTP response shape. */
export function toResponse<T>(result: ServiceResult<T>): Response {
  if (result.ok) {
    return Response.json(result.data);
  }
  return Response.json({ error: result.error }, { status: result.status });
}
