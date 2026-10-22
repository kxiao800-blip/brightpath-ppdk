import { verifySessionToken, type SessionClaims, type SessionRole } from "./jwt";

/**
 * RBAC guards for API route handlers (PRD §3 role matrix).
 *
 * Usage in a route handler:
 *   const auth = await authenticate(req);
 *   if (!auth) return unauthorized();
 *   if (!hasRole(auth, "teacher", "admin")) return forbidden();
 *
 * Semantics (T1.3 acceptance):
 *  - missing / invalid / expired token  -> 401
 *  - valid token with insufficient role -> 403
 * Student tokens can never pass staff guards and vice versa; the role claim
 * is the single source of truth.
 */

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) {
    return null;
  }
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

export async function authenticate(req: Request): Promise<SessionClaims | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  return verifySessionToken(token);
}

export function hasRole(claims: SessionClaims, ...allowed: SessionRole[]): boolean {
  return allowed.includes(claims.role);
}

/**
 * Type-safe staff role extraction: narrows SessionClaims to the
 * "teacher" | "admin" role value so route handlers can pass it to services
 * without a cast. Null for student claims (caller returns 403).
 */
export function staffRole(claims: SessionClaims): "teacher" | "admin" | null {
  return claims.role === "teacher" || claims.role === "admin" ? claims.role : null;
}

export function unauthorized(message = "Authentication required"): Response {
  return Response.json({ error: message }, { status: 401 });
}

export function forbidden(message = "Insufficient permissions"): Response {
  return Response.json({ error: message }, { status: 403 });
}
