import { afterAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { prisma } from "@/lib/db";
import { loginStaff } from "@/lib/services/auth";
import { listClassStudents } from "@/lib/services/binding";
import { GET, POST } from "@/app/api/teacher/classes/route";

/**
 * T2.2 integration: class management over the real database, exercised
 * through the API route handlers with real staff JWTs so the RBAC boundary
 * (401 without token, 403 for teacher on create) is covered end to end.
 * Classes created here are deleted in afterAll.
 */

const TEACHER = { email: "farah@brightpath.test", password: "Test1234!" };
const ADMIN = { email: "admin@brightpath.test", password: "Test1234!" };

// Confusion-safe alphabet used by the generator (no I/O/0/1).
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

const createdClassIds: string[] = [];

afterAll(async () => {
  await prisma.class.deleteMany({ where: { id: { in: createdClassIds } } });
  await prisma.$disconnect();
});

async function staffToken(creds: { email: string; password: string }): Promise<string> {
  const result = await loginStaff(creds.email, creds.password);
  if (!result.ok) throw new Error(`staff login failed: ${result.error}`);
  return result.data.token;
}

function apiRequest(method: string, token: string | null, body?: string): Request {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request("http://localhost/api/teacher/classes", {
    method,
    headers,
    body: body ?? undefined,
  });
}

describe("GET /api/teacher/classes", () => {
  it("rejects a missing staff token with 401", async () => {
    const res = await GET(apiRequest("GET", null));
    expect(res.status).toBe(401);
  });

  it("lists the seeded classes with student counts for a teacher", async () => {
    const token = await staffToken(TEACHER);
    const res = await GET(apiRequest("GET", token));
    expect(res.status).toBe(200);
    const classes = (await res.json()) as Array<{
      classCode: string;
      studentCount: number;
    }>;
    const sun = classes.find((c) => c.classCode === "SUN2026");
    const rain = classes.find((c) => c.classCode === "RAIN2026");

    // Each seeded class starts with four children; other integration files run
    // in parallel against the same database, so only assert the floor rather
    // than a fragile exact count.
    expect(sun?.studentCount).toBeGreaterThanOrEqual(4);
    expect(rain?.studentCount).toBeGreaterThanOrEqual(4);
  });
});

describe("POST /api/teacher/classes", () => {
  it("rejects a missing staff token with 401", async () => {
    const res = await POST(apiRequest("POST", null, JSON.stringify({ name: "X" })));
    expect(res.status).toBe(401);
  });

  it("lets an admin create a class with a unique, binding-usable code", async () => {
    const token = await staffToken(ADMIN);
    const res = await POST(
      apiRequest("POST", token, JSON.stringify({ name: "Test Moon Class" })),
    );
    expect(res.status).toBe(201);
    const created = (await res.json()) as {
      id: string;
      name: string;
      classCode: string;
      studentCount: number;
    };
    createdClassIds.push(created.id);

    expect(created.name).toBe("Test Moon Class");
    expect(created.studentCount).toBe(0);
    // system-generated unique code from the confusion-safe alphabet
    expect(created.classCode).toMatch(CODE_PATTERN);
    const withCode = await prisma.class.findMany({
      where: { classCode: created.classCode },
    });
    expect(withCode.length).toBe(1);

    // the new code resolves in binding flow step 1 (usable for binding)
    const wall = await listClassStudents(created.classCode);
    expect(wall.ok).toBe(true);
    if (wall.ok) {
      expect(wall.data.className).toBe("Test Moon Class");
      expect(wall.data.students).toEqual([]);
    }
  });

  it("rejects a teacher with 403 (admin-only creation)", async () => {
    const token = await staffToken(TEACHER);
    const res = await POST(
      apiRequest("POST", token, JSON.stringify({ name: "Nope Class" })),
    );
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toContain("admin");
    // nothing was created
    const nope = await prisma.class.findFirst({ where: { name: "Nope Class" } });
    expect(nope).toBeNull();
  });

  it("rejects an empty or missing name with 400", async () => {
    const token = await staffToken(ADMIN);
    const empty = await POST(apiRequest("POST", token, JSON.stringify({ name: "   " })));
    expect(empty.status).toBe(400);
    const missing = await POST(apiRequest("POST", token, JSON.stringify({})));
    expect(missing.status).toBe(400);
  });

  it("rejects malformed JSON with 400", async () => {
    const token = await staffToken(ADMIN);
    const res = await POST(apiRequest("POST", token, "not-json{"));
    expect(res.status).toBe(400);
  });

  it("allows two classes with the same name but distinct codes", async () => {
    const token = await staffToken(ADMIN);
    const first = await POST(
      apiRequest("POST", token, JSON.stringify({ name: "Twin Class" })),
    );
    const second = await POST(
      apiRequest("POST", token, JSON.stringify({ name: "Twin Class" })),
    );
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const a = (await first.json()) as { id: string; classCode: string };
    const b = (await second.json()) as { id: string; classCode: string };
    createdClassIds.push(a.id, b.id);
    expect(a.id).not.toBe(b.id);
    expect(a.classCode).not.toBe(b.classCode);
  });
});
