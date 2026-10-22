import { afterEach, describe, expect, it, vi } from "vitest";
import { parseStaffSession } from "@/lib/staff-session";

/**
 * T2.1 unit: the pure parser behind the dashboard guard. parseStaffSession
 * returning null for an expired stored session is exactly the condition that
 * makes the (dashboard) layout redirect to /teacher/login — both on mount and
 * on the periodic in-use expiry check.
 */

const NOW = Date.UTC(2026, 9, 22, 12, 0, 0);
const VALID = JSON.stringify({
  token: "staff-jwt",
  expiresAt: NOW + 60_000,
  user: { name: "Ms. Farah", role: "teacher" },
});

afterEach(() => {
  vi.useRealTimers();
});

describe("parseStaffSession", () => {
  it("accepts a valid unexpired session", () => {
    vi.setSystemTime(NOW);
    expect(parseStaffSession(VALID)).toEqual({
      token: "staff-jwt",
      expiresAt: NOW + 60_000,
      user: { name: "Ms. Farah", role: "teacher" },
    });
  });

  it("treats an expired session as absent (drives the login redirect)", () => {
    vi.setSystemTime(NOW);
    const expired = JSON.stringify({
      token: "staff-jwt",
      expiresAt: NOW - 1,
      user: { name: "Ms. Farah", role: "teacher" },
    });
    expect(parseStaffSession(expired)).toBeNull();
  });

  it("accepts the admin role", () => {
    vi.setSystemTime(NOW);
    const admin = JSON.stringify({
      token: "staff-jwt",
      expiresAt: NOW + 60_000,
      user: { name: "Admin", role: "admin" },
    });
    expect(parseStaffSession(admin)?.user.role).toBe("admin");
  });

  it("rejects missing input and malformed JSON", () => {
    vi.setSystemTime(NOW);
    expect(parseStaffSession(null)).toBeNull();
    expect(parseStaffSession("")).toBeNull();
    expect(parseStaffSession("not-json{")).toBeNull();
    expect(parseStaffSession("123")).toBeNull();
  });

  it("rejects wrong field shapes and non-staff roles", () => {
    vi.setSystemTime(NOW);
    expect(parseStaffSession("{}")).toBeNull();
    expect(
      parseStaffSession(
        JSON.stringify({
          token: "",
          expiresAt: NOW + 60_000,
          user: { name: "x", role: "teacher" },
        }),
      ),
    ).toBeNull();
    expect(
      parseStaffSession(
        JSON.stringify({
          token: "t",
          expiresAt: "soon",
          user: { name: "x", role: "teacher" },
        }),
      ),
    ).toBeNull();
    expect(
      parseStaffSession(
        JSON.stringify({
          token: "t",
          expiresAt: NOW + 60_000,
          user: { name: "x", role: "student" }, // student sessions can never pass the staff guard
        }),
      ),
    ).toBeNull();
    expect(
      parseStaffSession(
        JSON.stringify({ token: "t", expiresAt: NOW + 60_000 }), // no user
      ),
    ).toBeNull();
  });
});
