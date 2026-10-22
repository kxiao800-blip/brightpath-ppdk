import { SignJWT, jwtVerify } from "jose";

/**
 * JWT infrastructure for BrightPath (PRD F1 / baseline fix #4).
 *
 * Two strictly separated token kinds, distinguished by the `role` claim:
 *  - Student session JWT: role=student, carries studentId + bindingId, 12h expiry.
 *    Issued only through session resolution of an ACTIVE device binding.
 *  - Teacher/Admin JWT: role=teacher|admin, carries userId, 8h expiry.
 *    Issued only through the teacher email+password login.
 *
 * Security rule: a token of one kind must never grant access to APIs of the
 * other kind. Route handlers enforce this via `authenticate` + role checks
 * (401 for missing/invalid token, 403 for wrong role).
 */

export type SessionRole = "student" | "teacher" | "admin";

export interface StudentClaims {
  role: "student";
  studentId: string;
  bindingId: string;
}

export interface StaffClaims {
  role: "teacher" | "admin";
  userId: string;
  email: string;
}

export type SessionClaims = StudentClaims | StaffClaims;

const ISSUER = "brightpath";
const AUDIENCE = "brightpath-app";

/** PRD F1: short-lived student session (12h). Exported so API responses can
 *  tell the client when to re-resolve. */
export const STUDENT_SESSION_TTL_SECONDS = 12 * 60 * 60;

/** Teacher workday session; explicit logout + idle expiry (PRD F1). */
export const STAFF_SESSION_TTL_SECONDS = 8 * 60 * 60;

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set. Copy .env.example to .env first.");
  }
  return new TextEncoder().encode(secret);
}

export async function signStudentSession(
  claims: { studentId: string; bindingId: string },
): Promise<string> {
  return new SignJWT({
    role: "student",
    studentId: claims.studentId,
    bindingId: claims.bindingId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime(Math.floor(Date.now() / 1000) + STUDENT_SESSION_TTL_SECONDS)
    .sign(getSecret());
}

export async function signStaffSession(
  claims: { userId: string; email: string; role: "teacher" | "admin" },
): Promise<string> {
  return new SignJWT({
    role: claims.role,
    userId: claims.userId,
    email: claims.email,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime(Math.floor(Date.now() / 1000) + STAFF_SESSION_TTL_SECONDS)
    .sign(getSecret());
}

/**
 * Verify a session token of any kind. Returns the typed claims, or null when
 * the token is missing, malformed, signed by another secret, or expired.
 */
export async function verifySessionToken(
  token: string,
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    return parseClaims(payload);
  } catch {
    return null;
  }
}

function parseClaims(payload: Record<string, unknown>): SessionClaims | null {
  const role = payload.role;
  if (role === "student") {
    const { studentId, bindingId } = payload;
    if (typeof studentId === "string" && typeof bindingId === "string") {
      return { role, studentId, bindingId };
    }
    return null;
  }
  if (role === "teacher" || role === "admin") {
    const { userId, email } = payload;
    if (typeof userId === "string" && typeof email === "string") {
      return { role, userId, email };
    }
    return null;
  }
  return null;
}
