import { afterAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { loginStaff } from "@/lib/services/auth";
import { listClassStudents } from "@/lib/services/binding";
import { GET, POST } from "@/app/api/teacher/classes/route";
import { PATCH } from "@/app/api/teacher/classes/[classId]/route";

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
  await repo.learningClass.deleteMany({ where: { id: { in: createdClassIds } } });
  await closeDatabase();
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
    const withCode = await repo.learningClass.findMany({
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
    const nope = await repo.learningClass.findFirst({ where: { name: "Nope Class" } });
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

  it("rejects an invalid teacher account with 400 and leaves the class unassigned", async () => {
    const token = await staffToken(ADMIN);
    const res = await POST(
      apiRequest(
        "POST",
        token,
        JSON.stringify({ name: "Bad Teacher Class", teacherId: "ghost-user" }),
      ),
    );
    expect(res.status).toBe(400);
    const row = await repo.learningClass.findFirst({ where: { name: "Bad Teacher Class" } });
    expect(row).toBeNull();
  });
});

describe("class teacher assignment", () => {
  it("hides unassigned classes from teachers and shows them once assigned", async () => {
    const adminToken = await staffToken(ADMIN);
    const teacherToken = await staffToken(TEACHER);
    const farah = await repo.user.findUniqueOrThrow({
      where: { email: TEACHER.email },
      select: { id: true, name: true },
    });

    // Admin creates a class with no teacher.
    const created = await POST(
      apiRequest("POST", adminToken, JSON.stringify({ name: "Scoped Class" })),
    );
    expect(created.status).toBe(201);
    const klass = (await created.json()) as {
      id: string;
      teacher: { id: string } | null;
    };
    createdClassIds.push(klass.id);
    expect(klass.teacher).toBeNull();

    // The teacher cannot see it yet.
    const before = (await (await GET(apiRequest("GET", teacherToken))).json()) as Array<{
      id: string;
    }>;
    expect(before.some((row) => row.id === klass.id)).toBe(false);

    // Admin assigns it to the teacher (PATCH).
    const assigned = await PATCH(
      new Request(`http://localhost/api/teacher/classes/${klass.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ teacherId: farah.id }),
      }),
      { params: Promise.resolve({ classId: klass.id }) },
    );
    expect(assigned.status).toBe(200);
    const summary = (await assigned.json()) as {
      teacher: { id: string; name: string } | null;
    };
    expect(summary.teacher).toEqual({ id: farah.id, name: farah.name });

    // Now the teacher sees it in her own list.
    const after = (await (await GET(apiRequest("GET", teacherToken))).json()) as Array<{
      id: string;
      teacher: { id: string } | null;
    }>;
    const visible = after.find((row) => row.id === klass.id);
    expect(visible?.teacher?.id).toBe(farah.id);

    // Clearing the teacher hides it again.
    const cleared = await PATCH(
      new Request(`http://localhost/api/teacher/classes/${klass.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ teacherId: null }),
      }),
      { params: Promise.resolve({ classId: klass.id }) },
    );
    expect(cleared.status).toBe(200);
    expect(((await cleared.json()) as { teacher: unknown }).teacher).toBeNull();
    const hiddenAgain = (await (await GET(apiRequest("GET", teacherToken))).json()) as Array<{
      id: string;
    }>;
    expect(hiddenAgain.some((row) => row.id === klass.id)).toBe(false);
  });

  it("keeps assignment admin-only and validates ids", async () => {
    const adminToken = await staffToken(ADMIN);
    const teacherToken = await staffToken(TEACHER);
    const created = await POST(
      apiRequest("POST", adminToken, JSON.stringify({ name: "Assign Guard Class" })),
    );
    const klass = (await created.json()) as { id: string };
    createdClassIds.push(klass.id);

    const teacherAttempt = await PATCH(
      new Request(`http://localhost/api/teacher/classes/${klass.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${teacherToken}`,
        },
        body: JSON.stringify({ teacherId: null }),
      }),
      { params: Promise.resolve({ classId: klass.id }) },
    );
    expect(teacherAttempt.status).toBe(403);

    const badTeacher = await PATCH(
      new Request(`http://localhost/api/teacher/classes/${klass.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ teacherId: "ghost-user" }),
      }),
      { params: Promise.resolve({ classId: klass.id }) },
    );
    expect(badTeacher.status).toBe(400);

    const unknownClass = await PATCH(
      new Request("http://localhost/api/teacher/classes/ghost-class", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ teacherId: null }),
      }),
      { params: Promise.resolve({ classId: "ghost-class" }) },
    );
    expect(unknownClass.status).toBe(404);
  });
});
