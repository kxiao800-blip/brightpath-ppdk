import { beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import {
  signStaffSession,
  signStudentSession,
  verifySessionToken,
} from "../../src/lib/jwt";
import {
  authenticate,
  extractBearerToken,
  hasRole,
} from "../../src/lib/rbac";
import type { SessionRole } from "../../src/lib/jwt";

/**
 * T1.3 acceptance: unit test matrix of the RBAC guard — 3 roles x 4 API
 * classes. Guards follow the exact pattern used by real route handlers.
 */

beforeAll(() => {
  process.env.JWT_SECRET ??= "vitest-test-secret";
});

/** Mirrors the guard pattern used inside real route handlers. */
async function guardAs(req: Request, allowed: SessionRole[]): Promise<number> {
  const claims = await authenticate(req);
  if (!claims) return 401; // missing / invalid / expired
  return hasRole(claims, ...allowed) ? 200 : 403; // wrong role
}

function requestWithToken(token: string | null): Request {
  const headers = new Headers();
  if (token !== null) headers.set("authorization", `Bearer ${token}`);
  return new Request("https://brightpath.test/api/example", { headers });
}

describe("JWT issuance", () => {
  it("student token round-trips its claims", async () => {
    const token = await signStudentSession({
      studentId: "stu_1",
      bindingId: "bind_1",
    });
    const claims = await verifySessionToken(token);
    expect(claims).toEqual({
      role: "student",
      studentId: "stu_1",
      bindingId: "bind_1",
    });
  });

  it("teacher and admin tokens round-trip their claims", async () => {
    const teacher = await verifySessionToken(
      await signStaffSession({ userId: "u1", email: "t@x.test", role: "teacher" }),
    );
    expect(teacher).toEqual({ role: "teacher", userId: "u1", email: "t@x.test" });

    const admin = await verifySessionToken(
      await signStaffSession({ userId: "u2", email: "a@x.test", role: "admin" }),
    );
    expect(admin).toEqual({ role: "admin", userId: "u2", email: "a@x.test" });
  });
});

describe("RBAC guard matrix: 3 roles x 4 API classes", () => {
  // API classes taken from the PRD §3 permission matrix:
  const STUDENT_ONLY: SessionRole[] = ["student"]; // e.g. submit results
  const TEACHER_ONLY: SessionRole[] = ["teacher"]; // strict teacher guard
  const ADMIN_ONLY: SessionRole[] = ["admin"]; // e.g. create class/account
  const STAFF_ANY: SessionRole[] = ["teacher", "admin"]; // e.g. assign, reports

  it("student token: student API 200, every staff API 403", async () => {
    const token = await signStudentSession({ studentId: "s", bindingId: "b" });
    const req = requestWithToken(token);
    expect(await guardAs(req, STUDENT_ONLY)).toBe(200);
    expect(await guardAs(req, TEACHER_ONLY)).toBe(403);
    expect(await guardAs(req, ADMIN_ONLY)).toBe(403);
    expect(await guardAs(req, STAFF_ANY)).toBe(403);
  });

  it("teacher token: teacher 200, staff-any 200, student/admin 403", async () => {
    const token = await signStaffSession({ userId: "u", email: "t@x", role: "teacher" });
    const req = requestWithToken(token);
    expect(await guardAs(req, STUDENT_ONLY)).toBe(403);
    expect(await guardAs(req, TEACHER_ONLY)).toBe(200);
    expect(await guardAs(req, ADMIN_ONLY)).toBe(403);
    expect(await guardAs(req, STAFF_ANY)).toBe(200);
  });

  it("admin token: admin 200, staff-any 200, student/teacher 403", async () => {
    const token = await signStaffSession({ userId: "u", email: "a@x", role: "admin" });
    const req = requestWithToken(token);
    expect(await guardAs(req, STUDENT_ONLY)).toBe(403);
    expect(await guardAs(req, TEACHER_ONLY)).toBe(403);
    expect(await guardAs(req, ADMIN_ONLY)).toBe(200);
    expect(await guardAs(req, STAFF_ANY)).toBe(200);
  });
});

describe("authentication edge cases (401 family)", () => {
  it("no Authorization header -> 401 on every API class", async () => {
    const req = requestWithToken(null);
    expect(await guardAs(req, ["student"])).toBe(401);
    expect(await guardAs(req, ["teacher", "admin"])).toBe(401);
  });

  it("empty Bearer value is rejected", () => {
    const req = new Request("https://x.test", {
      headers: { authorization: "Bearer " },
    });
    expect(extractBearerToken(req)).toBeNull();
  });

  it("garbage token -> 401", async () => {
    const req = requestWithToken("not-a-jwt");
    expect(await guardAs(req, ["student"])).toBe(401);
  });

  it("expired token -> 401", async () => {
    const token = await new SignJWT({ role: "student", studentId: "s", bindingId: "b" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));
    const req = requestWithToken(token);
    expect(await guardAs(req, ["student"])).toBe(401);
  });

  it("token signed with a different secret -> null", async () => {
    const token = await signStudentSession({ studentId: "s", bindingId: "b" });
    process.env.JWT_SECRET = "another-secret";
    const claims = await verifySessionToken(token);
    process.env.JWT_SECRET = "vitest-test-secret";
    expect(claims).toBeNull();
  });

  it("tampered role claim invalidates signature", async () => {
    const token = await signStudentSession({ studentId: "s", bindingId: "b" });
    const [header, payload, signature] = token.split(".");
    const decoded = JSON.parse(
      Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString(),
    ) as Record<string, unknown>;
    decoded.role = "admin";
    const tampered = Buffer.from(JSON.stringify(decoded))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const req = requestWithToken(`${header}.${tampered}.${signature}`);
    expect(await guardAs(req, ["admin"])).toBe(401);
  });

  it("student-shaped payload missing bindingId is rejected", async () => {
    const token = await new SignJWT({ role: "student", studentId: "s" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("12h")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET!));
    expect(await verifySessionToken(token)).toBeNull();
  });
});
