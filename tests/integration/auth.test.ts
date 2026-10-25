import { describe, expect, it } from "vitest";
import "../helpers/load-env";
import { loginStaff } from "@/lib/services/auth";
import { verifySessionToken } from "@/lib/jwt";

/**
 * T1.3/T2.1 integration: staff login over the real database. The staff JWT
 * carries teacher/admin role claims that the RBAC matrix in
 * tests/unit/rbac-matrix.test.ts already covers.
 */

const TEACHER = { email: "farah@brightpath.test", password: "Test1234!" };
const ADMIN = { email: "admin@brightpath.test", password: "Test1234!" };

describe("staff login", () => {
  it("logs in a teacher with correct credentials and returns a verifiable staff JWT", async () => {
    const result = await loginStaff(TEACHER.email, TEACHER.password);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.user).toEqual({
      name: "Ms. Farah",
      role: "teacher",
      photoUrl: null,
    });
    expect(result.data.expiresAt).toBeGreaterThan(Date.now());

    const claims = await verifySessionToken(result.data.token);
    expect(claims).toMatchObject({
      role: "teacher",
      email: TEACHER.email,
      userId: expect.any(String),
    });
  });

  it("logs in an admin with the admin role claim", async () => {
    const result = await loginStaff(ADMIN.email, ADMIN.password);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.user.role).toBe("admin");
    const claims = await verifySessionToken(result.data.token);
    expect(claims && claims.role === "admin").toBe(true);
  });

  it("rejects a wrong password with 401", async () => {
    const result = await loginStaff(TEACHER.email, "WrongPass1!");
    expect(result).toEqual({ ok: false, status: 401, error: "Invalid email or password" });
  });

  it("rejects an unknown email with 401", async () => {
    const result = await loginStaff("ghost@brightpath.test", "Test1234!");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(401);
  });

  it("rejects empty input with 400", async () => {
    const result = await loginStaff("", "");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });
});
