import { afterAll, beforeAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, isUniqueViolation, repo, withTransaction } from "@/lib/repositories";
import { loginStaff } from "@/lib/services/auth";

/**
 * The Repository layer on a real Oracle database: dates survive the round
 * trip, a failed transaction leaves nothing behind, and the "one active
 * tablet per child" rule is enforced by the database itself.
 */

const stamp = Date.now().toString(36).toUpperCase();
let classId = "";
let studentId = "";

beforeAll(async () => {
  const klass = await repo.learningClass.create({
    data: { name: `Repo ${stamp}`, classCode: `RP${stamp}` },
  });
  classId = klass.id;
  const student = await repo.student.create({
    data: { displayName: "Repo Child", avatar: "cat", classId },
  });
  studentId = student.id;
});

afterAll(async () => {
  await repo.deviceBinding.deleteMany({ where: { studentId } });
  await repo.student.deleteMany({ where: { classId } });
  await repo.learningClass.deleteMany({ where: { id: classId } });
  await closeDatabase();
});

describe("Oracle repositories", () => {
  it("returns the exact instant that was stored", async () => {
    const boundAt = new Date("2026-12-21T17:45:12.345Z");
    const row = await repo.deviceBinding.create({
      data: { studentId, tokenHash: `time-${stamp}`, status: "UNBOUND", boundAt },
    });
    const read = await repo.deviceBinding.findUniqueOrThrow({ where: { id: row.id } });
    expect(read.boundAt.toISOString()).toBe(boundAt.toISOString());
  });

  it("rolls everything back when a step in a transaction fails", async () => {
    const code = `TX${stamp}`;
    await expect(
      withTransaction(async () => {
        await repo.learningClass.create({ data: { name: "Half done", classCode: code } });
        throw new Error("second step failed");
      }),
    ).rejects.toThrow("second step failed");
    expect(await repo.learningClass.findUnique({ where: { classCode: code } })).toBeNull();
  });

  it("lets the database refuse a second active tablet for one child", async () => {
    await repo.deviceBinding.create({
      data: { studentId, tokenHash: `a-${stamp}`, status: "ACTIVE", boundAt: new Date() },
    });
    const second = repo.deviceBinding.create({
      data: { studentId, tokenHash: `b-${stamp}`, status: "ACTIVE", boundAt: new Date() },
    });
    await expect(second).rejects.toSatisfy(isUniqueViolation);
  });

  it("refuses a delete without a filter", async () => {
    await expect(repo.student.deleteMany({ where: {} })).rejects.toThrow();
    expect(await repo.student.count({ where: { classId } })).toBe(1);
  });

  it("treats text with quotes as data, never as SQL", async () => {
    const name = "x' OR '1'='1";
    expect(await repo.student.count({ where: { displayName: name } })).toBe(0);
  });
});

describe("staff ID sign-in (A1 §1.3.1)", () => {
  it("accepts the staff ID in any letter case with the same password", async () => {
    const result = await loginStaff("tch001", "Test1234!");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.user.role).toBe("teacher");
  });

  it("does not reveal whether the staff ID or the password was wrong", async () => {
    const wrongId = await loginStaff("TCH999", "Test1234!");
    const wrongPassword = await loginStaff("TCH001", "WrongPass1!");
    expect(wrongId).toEqual(wrongPassword);
  });
});
