import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { sha256Hex } from "@/lib/api-helpers";
import { resolveStudentSession } from "@/lib/services/binding";
import { exitStudentDevice } from "@/lib/services/device-exit";

/**
 * Child-device sign out ("leave this tablet") integration:
 * a teacher password releases the binding, history survives, and the same
 * tablet cannot resolve a session afterwards. Fixtures are created and
 * removed by this suite only — never the seeded demo classes.
 */

const FARAH = { email: "farah@brightpath.test", password: "Test1234!" };
const TAN = { email: "tan@brightpath.test", password: "Test1234!" };
const ADMIN = { email: "admin@brightpath.test", password: "Test1234!" };

let farahId = "";
let tanId = "";
let classId = "";
let otherClassId = "";
let kidId = "";
let otherKidId = "";

const suffix = randomUUID().slice(0, 6);

beforeAll(async () => {
  const farah = await repo.user.findUnique({ where: { email: FARAH.email } });
  const tan = await repo.user.findUnique({ where: { email: TAN.email } });
  if (!farah || !tan) throw new Error("seeded staff missing");
  farahId = farah.id;
  tanId = tan.id;

  const klass = await repo.learningClass.create({
    data: {
      name: "Exit Test Class",
      classCode: `EXT${suffix}`.toUpperCase().slice(0, 8),
      teacherId: farahId,
    },
  });
  classId = klass.id;

  const other = await repo.learningClass.create({
    data: {
      name: "Exit Other Class",
      classCode: `EXO${suffix}`.toUpperCase().slice(0, 8),
      teacherId: tanId,
    },
  });
  otherClassId = other.id;

  const kid = await repo.student.create({
    data: { displayName: "Exit Kid", avatar: "cat", classId },
  });
  kidId = kid.id;
  const otherKid = await repo.student.create({
    data: { displayName: "Exit Other Kid", avatar: "fox", classId: otherClassId },
  });
  otherKidId = otherKid.id;
});

beforeEach(async () => {
  await repo.deviceBinding.deleteMany({
    where: { studentId: { in: [kidId, otherKidId] } },
  });
});

afterAll(async () => {
  await repo.deviceBinding.deleteMany({
    where: { studentId: { in: [kidId, otherKidId] } },
  });
  await repo.student.deleteMany({ where: { id: { in: [kidId, otherKidId] } } });
  await repo.learningClass.deleteMany({ where: { id: { in: [classId, otherClassId] } } });
  await closeDatabase();
});

async function bind(studentId: string): Promise<string> {
  const token = randomUUID();
  await repo.deviceBinding.create({
    data: { studentId, tokenHash: sha256Hex(token), status: "ACTIVE" },
  });
  return token;
}

describe("POST /api/session/exit (service)", () => {
  it("rejects a wrong teacher password and keeps the binding ACTIVE", async () => {
    const token = await bind(kidId);
    const result = await exitStudentDevice({
      deviceToken: token,
      email: FARAH.email,
      password: "WrongPass1!",
    });
    expect(result).toMatchObject({ ok: false, status: 401 });

    const binding = await repo.deviceBinding.findUnique({
      where: { tokenHash: sha256Hex(token) },
    });
    expect(binding?.status).toBe("ACTIVE");
  });

  it("rejects a teacher from another class with 403", async () => {
    const token = await bind(otherKidId);
    const result = await exitStudentDevice({
      deviceToken: token,
      email: FARAH.email,
      password: FARAH.password,
    });
    expect(result).toMatchObject({ ok: false, status: 403 });
  });

  it("a teacher signs the child out; history stays and the token stops resolving", async () => {
    const token = await bind(kidId);

    const result = await exitStudentDevice({
      deviceToken: token,
      email: FARAH.email,
      password: FARAH.password,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.studentId).toBe(kidId);
    expect(result.data.historyPreserved).toBe(true);

    const binding = await repo.deviceBinding.findUnique({
      where: { tokenHash: sha256Hex(token) },
    });
    expect(binding?.status).toBe("UNBOUND");
    expect(binding?.unboundAt).not.toBeNull();

    // the tablet can no longer resolve a session (class code needed again)
    expect(await resolveStudentSession(sha256Hex(token))).toMatchObject({
      ok: false,
      status: 401,
    });

    // the child profile and its history still exist
    const student = await repo.student.findUnique({ where: { id: kidId } });
    expect(student?.deletedAt).toBeNull();

    // a second exit attempt has nothing to release
    const again = await exitStudentDevice({
      deviceToken: token,
      email: FARAH.email,
      password: FARAH.password,
    });
    expect(again).toMatchObject({ ok: false, status: 401 });
  });

  it("lets an admin release any class, and validates missing input", async () => {
    const token = await bind(otherKidId);
    const admin = await exitStudentDevice({
      deviceToken: token,
      email: ADMIN.email,
      password: ADMIN.password,
    });
    expect(admin.ok).toBe(true);

    const noToken = await exitStudentDevice({ email: FARAH.email, password: FARAH.password });
    expect(noToken).toMatchObject({ ok: false, status: 400 });

    const token2 = await bind(kidId);
    const noCreds = await exitStudentDevice({ deviceToken: token2 });
    expect(noCreds).toMatchObject({ ok: false, status: 400 });
  });
});
