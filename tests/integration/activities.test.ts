import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { signStudentSession } from "@/lib/jwt";
import { loginStaff } from "@/lib/services/auth";
import { sha256Hex } from "@/lib/api-helpers";
import { GET as listActivities } from "@/app/api/student/activities/route";
import { GET as getActivity } from "@/app/api/student/activities/[assignmentId]/route";

/**
 * T4.3 integration: the student activity APIs over the real database.
 * Verifies the RBAC boundary (401 / 403), student scoping (another student's
 * assignment is a 404), and that engine-ready content (revision + grouped
 * items) reaches the player. Temp rows are removed in afterAll.
 */

const staffAccount = { email: "farah@brightpath.test", password: "Test1234!" };

let studentId = "";
let bindingId = "";
let assignmentId = "";
let classId = "";
let activityId = "";
let activityRevision = 0;
let studentToken = "";

function apiRequest(token: string | null): Request {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request("http://localhost/api/student/activities", { headers });
}

function detailRequest(token: string | null): Request {
  return new Request(`http://localhost/api/student/activities/${assignmentId}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

beforeAll(async () => {
  const activity = await repo.learningActivity.findFirst({
    where: { engineType: "PAIRING", deletedAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (!activity) throw new Error("Seed data missing: run npm run db:seed first");
  activityId = activity.id;
  activityRevision = activity.revision;

  const klass = await repo.learningClass.create({
    data: {
      name: "Activity Route Test Class",
      classCode: `ATC${Date.now().toString(36).slice(-3).toUpperCase()}`,
    },
  });
  classId = klass.id;

  const student = await repo.student.create({
    data: { displayName: "Activity Route Test", avatar: "cat", classId },
  });
  studentId = student.id;

  const binding = await repo.deviceBinding.create({
    data: { studentId, tokenHash: sha256Hex(`test-device-${studentId}`) },
  });
  bindingId = binding.id;

  const assignment = await repo.assignment.create({
    data: { activityId, studentId, difficulty: "EASY" },
  });
  assignmentId = assignment.id;

  studentToken = await signStudentSession({ studentId, bindingId });
});

afterAll(async () => {
  if (assignmentId) await repo.assignment.deleteMany({ where: { id: assignmentId } });
  if (bindingId) await repo.deviceBinding.deleteMany({ where: { id: bindingId } });
  if (studentId) await repo.student.deleteMany({ where: { id: studentId } });
  if (classId) await repo.learningClass.deleteMany({ where: { id: classId } });
  await closeDatabase();
});

describe("GET /api/student/activities", () => {
  it("rejects a missing token with 401", async () => {
    const res = await listActivities(apiRequest(null));
    expect(res.status).toBe(401);
  });

  it("rejects a staff token with 403 (role separation)", async () => {
    const login = await loginStaff(staffAccount.email, staffAccount.password);
    if (!login.ok) throw new Error(login.error);
    const res = await listActivities(apiRequest(login.data.token));
    expect(res.status).toBe(403);
  });

  it("lists only the student's own assignments with a picture cover", async () => {
    const res = await listActivities(apiRequest(studentToken));
    expect(res.status).toBe(200);
    const activities = (await res.json()) as Array<{
      assignmentId: string;
      activityId: string;
      engineType: string;
      revision: number;
      difficulty: string;
      coverImageUrl: string | null;
    }>;
    expect(activities).toHaveLength(1);
    expect(activities[0].assignmentId).toBe(assignmentId);
    expect(activities[0].activityId).toBe(activityId);
    expect(activities[0].engineType).toBe("PAIRING");
    expect(activities[0].revision).toBe(activityRevision);
    expect(activities[0].difficulty).toBe("EASY");
    expect(activities[0].coverImageUrl).toMatch(/^\/gallery\/.+\.(jpg|png)$/);
  });
});

describe("GET /api/student/activities/[assignmentId]", () => {
  it("rejects a missing token with 401", async () => {
    const res = await getActivity(detailRequest(null), {
      params: Promise.resolve({ assignmentId }),
    });
    expect(res.status).toBe(401);
  });

  it("returns engine-ready content: revision, prompt and options", async () => {
    const res = await getActivity(detailRequest(studentToken), {
      params: Promise.resolve({ assignmentId }),
    });
    expect(res.status).toBe(200);
    const content = (await res.json()) as {
      activityId: string;
      revision: number;
      engineType: string;
      difficulty: string;
      items: Array<{
        kind: string;
        groupId: string;
        isCorrect: boolean;
        imageUrl: string | null;
        promptEn: string | null;
      }>;
    };
    expect(content.activityId).toBe(activityId);
    expect(content.revision).toBe(activityRevision);
    expect(content.engineType).toBe("PAIRING");
    expect(content.difficulty).toBe("EASY");

    const groups = new Set(content.items.map((item) => item.groupId));
    expect(groups.size).toBeGreaterThanOrEqual(3);
    expect(content.items.filter((item) => item.kind === "PROMPT")).toHaveLength(groups.size);
    for (const groupId of groups) {
      const options = content.items.filter(
        (item) => item.groupId === groupId && item.kind === "OPTION",
      );
      expect(options.filter((item) => item.isCorrect)).toHaveLength(1);
      // Picture→word packs answer with text; listening packs answer with a
      // picture. Either way every option must carry something renderable.
      expect(
        options.every((item) => item.imageUrl !== null || item.promptEn !== null),
      ).toBe(true);
    }
  });

  it("returns 404 for another student's assignment", async () => {
    const other = await repo.assignment.findFirst({
      where: { studentId: { not: studentId } },
      orderBy: { assignedAt: "asc" },
    });
    if (!other) throw new Error("Seed data missing: another student's assignment");
    const res = await getActivity(detailRequest(studentToken), {
      params: Promise.resolve({ assignmentId: other.id }),
    });
    expect(res.status).toBe(404);
  });
});
