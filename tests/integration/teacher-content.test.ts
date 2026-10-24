import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { prisma } from "@/lib/db";
import { signStudentSession } from "@/lib/jwt";
import { loginStaff } from "@/lib/services/auth";
import { sha256Hex } from "@/lib/api-helpers";
import {
  GET as listLibrary,
  POST as createActivityRoute,
} from "@/app/api/teacher/activities/route";
import {
  DELETE as deleteActivityRoute,
  GET as getEditorActivity,
  PATCH as patchActivityRoute,
} from "@/app/api/teacher/activities/[activityId]/route";
import { POST as assignRoute } from "@/app/api/teacher/assignments/route";
import { GET as listStudentActivitiesRoute } from "@/app/api/student/activities/route";
import { POST as submitResultRoute } from "@/app/api/student/results/route";
import { GET as studentReportRoute } from "@/app/api/teacher/reports/[studentId]/route";

/**
 * T8.1 + T8.4 + T8.5 against the real database:
 *  - teacher content is created, editable (revision + 1) and soft-deleted
 *  - assigning reaches the student queue and is idempotent on difficulty
 *  - history rows keep the revision the child answered at, before and after
 *    an edit or a delete (the T8.5 "data unchanged" comparison)
 */

const staffAccount = { email: "farah@brightpath.test", password: "Test1234!" };

let classId = "";
let otherClassId = "";
let otherStudentId = "";
let studentIds: string[] = [];
let bindingIds: string[] = [];
let studentTokens: string[] = [];
let staffToken = "";
let activityId = "";
let assignmentIds: string[] = [];
let resultId = "";
let resultIds: string[] = [];

function staffRequest(
  path: string,
  init: RequestInit & { token?: string } = {},
): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    authorization: `Bearer ${init.token ?? staffToken}`,
  };
  return new Request(`http://localhost${path}`, { ...init, headers });
}

function studentRequest(path: string, token: string): Request {
  return new Request(`http://localhost${path}`, {
    headers: { authorization: `Bearer ${token}` },
  });
}

async function createContent(overrides: Record<string, unknown> = {}) {
  const body = {
    titleEn: "Teacher Test Pairs",
    titleMs: "Pasangan Ujian",
    engineType: "PAIRING",
    groups: [
      {
        promptEn: "cat",
        promptMs: "kucing",
        imageUrl: "/gallery/cat.jpg",
        options: [
          { imageUrl: "/gallery/cat.jpg", textEn: "cat", correct: true },
          { imageUrl: "/gallery/dog.jpg", textEn: "dog", correct: false },
          { imageUrl: "/gallery/fish.jpg", textEn: "fish", correct: false },
        ],
      },
    ],
    ...overrides,
  };
  return createActivityRoute(
    staffRequest("/api/teacher/activities", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}

beforeAll(async () => {
  const login = await loginStaff(staffAccount.email, staffAccount.password);
  if (!login.ok) throw new Error(login.error);
  staffToken = login.data.token;

  // An interrupted earlier run can leave test content in the shared database,
  // where it would show up in children's card decks (a cat cover opening a
  // puzzle). Remove those rows before creating fresh fixtures.
  const stale = await prisma.activity.findMany({
    where: { source: "TEACHER_CREATED", titleEn: { startsWith: "Teacher Test" } },
    select: { id: true },
  });
  for (const row of stale) {
    const staleAssignments = await prisma.assignment.findMany({
      where: { activityId: row.id },
      select: { id: true },
    });
    const staleAssignmentIds = staleAssignments.map((item) => item.id);
    if (staleAssignmentIds.length > 0) {
      await prisma.activityResult.deleteMany({
        where: { assignmentId: { in: staleAssignmentIds } },
      });
      await prisma.assignmentBest.deleteMany({
        where: { assignmentId: { in: staleAssignmentIds } },
      });
      await prisma.assignment.deleteMany({ where: { id: { in: staleAssignmentIds } } });
    }
    await prisma.activityItem.deleteMany({ where: { activityId: row.id } });
    await prisma.activity.deleteMany({ where: { id: row.id } });
  }

  const teacherUser = await prisma.user.findUniqueOrThrow({
    where: { email: staffAccount.email },
    select: { id: true },
  });

  const klass = await prisma.class.create({
    data: {
      name: "Teacher Content Test Class",
      classCode: `TCN${Date.now().toString(36).slice(-3).toUpperCase()}`,
      teacherId: teacherUser.id,
    },
  });
  classId = klass.id;

  // A child in an unassigned class: assigning here must be refused.
  const other = await prisma.class.create({
    data: {
      name: "Teacher Content Other Class",
      classCode: `TCO${Date.now().toString(36).slice(-3).toUpperCase()}`,
    },
  });
  otherClassId = other.id;
  const otherStudent = await prisma.student.create({
    data: { displayName: "Content Stranger", avatar: "owl", classId: other.id },
  });
  otherStudentId = otherStudent.id;

  for (const [index, name] of ["Content Kid One", "Content Kid Two"].entries()) {
    const student = await prisma.student.create({
      data: { displayName: name, avatar: index === 0 ? "fox" : "cat", classId },
    });
    const binding = await prisma.deviceBinding.create({
      data: { studentId: student.id, tokenHash: sha256Hex(`content-${student.id}`) },
    });
    studentIds.push(student.id);
    bindingIds.push(binding.id);
    studentTokens.push(
      await signStudentSession({ studentId: student.id, bindingId: binding.id }),
    );
  }
});

afterAll(async () => {
  if (resultIds.length > 0) {
    await prisma.activityResult.deleteMany({ where: { id: { in: resultIds } } });
  }
  if (studentIds.length > 0) {
    await prisma.assignmentBest.deleteMany({
      where: { studentId: { in: studentIds } },
    });
    await prisma.assignment.deleteMany({ where: { studentId: { in: studentIds } } });
  }
  if (activityId) {
    await prisma.activityItem.deleteMany({ where: { activityId } });
    await prisma.activity.deleteMany({ where: { id: activityId } });
  }
  if (bindingIds.length > 0) {
    await prisma.deviceBinding.deleteMany({ where: { id: { in: bindingIds } } });
  }
  if (studentIds.length > 0) {
    await prisma.student.deleteMany({ where: { id: { in: studentIds } } });
  }
  if (otherStudentId) {
    await prisma.student.deleteMany({ where: { id: otherStudentId } });
  }
  if (classId) await prisma.class.deleteMany({ where: { id: classId } });
  if (otherClassId) await prisma.class.deleteMany({ where: { id: otherClassId } });
  await prisma.$disconnect();
});

describe("T8.4 content CRUD", () => {
  it("creates teacher content at revision 1 and lists it in the library", async () => {
    const res = await createContent();
    expect(res.status).toBe(201);
    const created = (await res.json()) as {
      id: string;
      revision: number;
      questionCount: number;
    };
    activityId = created.id;
    expect(created.revision).toBe(1);
    expect(created.questionCount).toBe(1);

    const library = await listLibrary(staffRequest("/api/teacher/activities"));
    expect(library.status).toBe(200);
    const rows = (await library.json()) as Array<{
      id: string;
      source: string;
      revision: number;
      questionCount: number;
    }>;
    const row = rows.find((item) => item.id === activityId);
    expect(row?.source).toBe("TEACHER_CREATED");
    expect(row?.revision).toBe(1);
    expect(row?.questionCount).toBe(1);
  });

  it("rejects unsupported engines, missing pictures and ambiguous answers", async () => {
    const unknown = await createContent({ engineType: "SNAKES_AND_LADDERS" });
    expect(unknown.status).toBe(400);

    const noPicture = await createContent({
      groups: [
        {
          promptEn: "cat",
          options: [
            { imageUrl: "/gallery/cat.jpg", correct: true },
            { imageUrl: "/gallery/dog.jpg" },
          ],
        },
      ],
    });
    expect(noPicture.status).toBe(400);

    const twoCorrect = await createContent({
      groups: [
        {
          promptEn: "cat",
          imageUrl: "/gallery/cat.jpg",
          options: [
            { imageUrl: "/gallery/cat.jpg", correct: true },
            { imageUrl: "/gallery/dog.jpg", correct: true },
          ],
        },
      ],
    });
    expect(twoCorrect.status).toBe(400);
  });

  it("accepts a picture-only puzzle activity (no options)", async () => {
    const res = await createContent({
      titleEn: "Teacher Test Puzzle",
      titleMs: "Teka Ujian",
      engineType: "PUZZLE",
      groups: [
        {
          promptEn: "Assemble the picture",
          imageUrl: "/gallery/puzzle-sea.jpg",
          options: [],
        },
      ],
    });
    expect(res.status).toBe(201);
    const created = (await res.json()) as { id: string; questionCount: number };
    expect(created.questionCount).toBe(1);

    const editor = await getEditorActivity(
      staffRequest(`/api/teacher/activities/${created.id}`),
      { params: Promise.resolve({ activityId: created.id }) },
    );
    expect(editor.status).toBe(200);
    const data = (await editor.json()) as {
      groups: Array<{ imageUrl: string | null; options: unknown[] }>;
    };
    expect(data.groups[0].imageUrl).toBe("/gallery/puzzle-sea.jpg");
    expect(data.groups[0].options).toEqual([]);

    await prisma.activityItem.deleteMany({ where: { activityId: created.id } });
    await prisma.activity.deleteMany({ where: { id: created.id } });
  });

  it("keeps student tokens out of the teacher content APIs", async () => {
    const res = await createActivityRoute(
      new Request("http://localhost/api/teacher/activities", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${studentTokens[0]}`,
        },
        body: JSON.stringify({ titleEn: "Sneaky" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("returns an editor payload rebuilt from the stored items", async () => {
    const res = await getEditorActivity(
      staffRequest(`/api/teacher/activities/${activityId}`),
      { params: Promise.resolve({ activityId }) },
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      revision: number;
      groups: Array<{ promptEn: string; options: Array<{ correct: boolean }> }>;
    };
    expect(data.revision).toBe(1);
    expect(data.groups[0].promptEn).toBe("cat");
    expect(data.groups[0].options.filter((option) => option.correct)).toHaveLength(1);
  });
});

describe("T8.1 assigning", () => {
  it("assigns to several students and reaches their activity queue", async () => {
    const res = await assignRoute(
      staffRequest("/api/teacher/assignments", {
        method: "POST",
        body: JSON.stringify({
          activityId,
          studentIds,
          difficulty: "NORMAL",
        }),
      }),
    );
    expect(res.status).toBe(201);
    const data = (await res.json()) as {
      assignedCount: number;
      updatedCount: number;
      students: Array<{ assignmentId: string }>;
    };
    expect(data.assignedCount).toBe(2);
    expect(data.updatedCount).toBe(0);
    assignmentIds = data.students.map((row) => row.assignmentId);

    const queue = await listStudentActivitiesRoute(
      studentRequest("/api/student/activities", studentTokens[0]),
    );
    expect(queue.status).toBe(200);
    const cards = (await queue.json()) as Array<{
      assignmentId: string;
      difficulty: string;
      revision: number;
      titleEn: string;
    }>;
    expect(cards).toHaveLength(1);
    expect(cards[0].assignmentId).toBe(assignmentIds[0]);
    expect(cards[0].difficulty).toBe("NORMAL");
    expect(cards[0].revision).toBe(1);
    expect(cards[0].titleEn).toBe("Teacher Test Pairs");
  });

  it("treats a second assignment as a difficulty update, not a duplicate card", async () => {
    const res = await assignRoute(
      staffRequest("/api/teacher/assignments", {
        method: "POST",
        body: JSON.stringify({ activityId, studentIds, difficulty: "EASY" }),
      }),
    );
    expect(res.status).toBe(201);
    const data = (await res.json()) as {
      assignedCount: number;
      updatedCount: number;
    };
    expect(data.assignedCount).toBe(0);
    expect(data.updatedCount).toBe(2);

    const queue = await listStudentActivitiesRoute(
      studentRequest("/api/student/activities", studentTokens[0]),
    );
    const cards = (await queue.json()) as Array<{ difficulty: string }>;
    expect(cards).toHaveLength(1);
    expect(cards[0].difficulty).toBe("EASY");
  });

  it("rejects unknown activities and student-token callers", async () => {
    const unknown = await assignRoute(
      staffRequest("/api/teacher/assignments", {
        method: "POST",
        body: JSON.stringify({
          activityId: "does-not-exist",
          studentIds: [studentIds[0]],
          difficulty: "NORMAL",
        }),
      }),
    );
    expect(unknown.status).toBe(404);

    const studentCaller = await assignRoute(
      new Request("http://localhost/api/teacher/assignments", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${studentTokens[0]}`,
        },
        body: JSON.stringify({ activityId, studentIds, difficulty: "NORMAL" }),
      }),
    );
    expect(studentCaller.status).toBe(403);
  });

  it("rejects an invalid difficulty", async () => {
    const res = await assignRoute(
      staffRequest("/api/teacher/assignments", {
        method: "POST",
        body: JSON.stringify({
          activityId,
          studentIds: [studentIds[0]],
          difficulty: "HARD",
        }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it("refuses to assign work to a child in another teacher's class", async () => {
    const res = await assignRoute(
      staffRequest("/api/teacher/assignments", {
        method: "POST",
        body: JSON.stringify({
          activityId,
          studentIds: [otherStudentId],
          difficulty: "NORMAL",
        }),
      }),
    );
    expect(res.status).toBe(403);
    expect((await res.json()).error).toContain("not in your classes");
    const stray = await prisma.assignment.count({ where: { studentId: otherStudentId } });
    expect(stray).toBe(0);
  });
});

describe("T8.5 history bound to the answered revision", () => {
  it("records a run at v1 and reports it unchanged after an edit", async () => {
    resultId = randomUUID();
    resultIds.push(resultId);
    const submitted = await submitResultRoute(
      new Request("http://localhost/api/student/results", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${studentTokens[0]}`,
        },
        body: JSON.stringify({
          resultId,
          assignmentId: assignmentIds[0],
          activityRevision: 1,
          correctCount: 1,
          totalItems: 1,
          durationMs: 8000,
          completedAt: new Date().toISOString(),
        }),
      }),
    );
    expect(submitted.status).toBe(200);

    const before = await studentReportRoute(
      staffRequest(`/api/teacher/reports/${studentIds[0]}`),
      { params: Promise.resolve({ studentId: studentIds[0] }) },
    );
    expect(before.status).toBe(200);
    const beforeReport = (await before.json()) as {
      activities: Array<{ currentRevision: number; bestStars: number }>;
      history: Array<{
        resultId: string;
        activityRevision: number;
        stars: number;
        syncedFrom: string;
      }>;
    };
    expect(beforeReport.history).toHaveLength(1);
    expect(beforeReport.history[0]).toMatchObject({
      resultId,
      activityRevision: 1,
      stars: 3,
      syncedFrom: "ONLINE",
    });
    expect(beforeReport.activities[0].currentRevision).toBe(1);

    const edit = await patchActivityRoute(
      staffRequest(`/api/teacher/activities/${activityId}`, {
        method: "PATCH",
        body: JSON.stringify({
          titleEn: "Teacher Test Pairs (edited)",
          engineType: "PAIRING",
          groups: [
            {
              promptEn: "sun",
              imageUrl: "/gallery/sun.png",
              options: [
                { imageUrl: "/gallery/sun.png", correct: true },
                { imageUrl: "/gallery/star.png", correct: false },
              ],
            },
          ],
        }),
      }),
      { params: Promise.resolve({ activityId }) },
    );
    expect(edit.status).toBe(200);
    const edited = (await edit.json()) as { revision: number };
    expect(edited.revision).toBe(2);

    const after = await studentReportRoute(
      staffRequest(`/api/teacher/reports/${studentIds[0]}`),
      { params: Promise.resolve({ studentId: studentIds[0] }) },
    );
    const afterReport = (await after.json()) as {
      activities: Array<{ currentRevision: number; bestStars: number }>;
      history: Array<{ resultId: string; activityRevision: number; stars: number }>;
    };
    expect(afterReport.activities[0].currentRevision).toBe(2);
    expect(afterReport.activities[0].bestStars).toBe(3);
    expect(afterReport.history).toEqual([
      { ...afterReport.history[0], resultId, activityRevision: 1, stars: 3 },
    ]);
  });

  it("soft-deletes: the card disappears but history and totals remain", async () => {
    const removed = await deleteActivityRoute(
      staffRequest(`/api/teacher/activities/${activityId}`, { method: "DELETE" }),
      { params: Promise.resolve({ activityId }) },
    );
    expect(removed.status).toBe(200);

    const library = await listLibrary(staffRequest("/api/teacher/activities"));
    const rows = (await library.json()) as Array<{ id: string }>;
    expect(rows.some((row) => row.id === activityId)).toBe(false);

    const queue = await listStudentActivitiesRoute(
      studentRequest("/api/student/activities", studentTokens[0]),
    );
    expect((await queue.json()) as unknown[]).toHaveLength(0);

    const report = await studentReportRoute(
      staffRequest(`/api/teacher/reports/${studentIds[0]}`),
      { params: Promise.resolve({ studentId: studentIds[0] }) },
    );
    const data = (await report.json()) as {
      totals: { totalStars: number };
      activities: Array<{ activityDeleted: boolean; bestStars: number }>;
      history: Array<{ activityRevision: number; stars: number }>;
    };
    expect(data.totals.totalStars).toBe(3);
    expect(data.activities[0].activityDeleted).toBe(true);
    expect(data.activities[0].bestStars).toBe(3);
    expect(data.history[0]).toMatchObject({ activityRevision: 1, stars: 3 });
  });

  it("refuses to edit or delete an activity that is already gone", async () => {
    const edit = await patchActivityRoute(
      staffRequest(`/api/teacher/activities/${activityId}`, {
        method: "PATCH",
        body: JSON.stringify({ titleEn: "Ghost" }),
      }),
      { params: Promise.resolve({ activityId }) },
    );
    expect(edit.status).toBe(404);

    const removed = await deleteActivityRoute(
      staffRequest(`/api/teacher/activities/${activityId}`, { method: "DELETE" }),
      { params: Promise.resolve({ activityId }) },
    );
    expect(removed.status).toBe(404);
  });
});
