import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import "../helpers/load-env";
import { closeDatabase, repo } from "@/lib/repositories";
import { loginStaff } from "@/lib/services/auth";
import {
  createTeacher,
  listTeachers,
  resetPassword,
  updateTeacherPhoto,
  updateTeacherProfile,
} from "@/lib/services/teachers";

/**
 * T2.4 integration: teacher account management, admin only. Covers the two
 * acceptance cases — a newly created teacher can sign in, and after a reset
 * the OLD password no longer works (401) while the new one does.
 */

const TEACHER = { email: "farah@brightpath.test", password: "Test1234!" };
const ADMIN = { email: "admin@brightpath.test", password: "Test1234!" };

const createdUserIds: string[] = [];
const NEW_TEACHER = {
  name: "Mr. Test Zaki",
  email: `zaki-${randomUUID().slice(0, 8)}@brightpath.test`,
  password: "FirstPass123!",
};

afterAll(async () => {
  await repo.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await closeDatabase();
});

describe("admin-only boundary", () => {
  it("rejects a teacher from listing accounts with 403", async () => {
    const result = await listTeachers("teacher");
    expect(result).toMatchObject({
      ok: false,
      status: 403,
      error: expect.stringContaining("admin"),
    });
  });

  it("rejects a teacher from creating an account with 403", async () => {
    const result = await createTeacher("teacher", NEW_TEACHER);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });

  it("rejects a teacher from resetting a password with 403", async () => {
    const result = await resetPassword("teacher", "some-id", "Whatever123");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });

  it("rejects a teacher from editing staff details with 403", async () => {
    const result = await updateTeacherProfile("teacher", "some-id", { name: "Nope" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
  });
});

describe("admin management", () => {
  it("lists the seeded staff accounts", async () => {
    const result = await listTeachers("admin");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const emails = result.data.map((a) => a.email);
    expect(emails).toContain(ADMIN.email);
    expect(emails).toContain(TEACHER.email);
    const admin = result.data.find((a) => a.email === ADMIN.email);
    expect(admin?.role).toBe("admin");
  });

  it("creates a teacher who can then sign in", async () => {
    const created = await createTeacher("admin", NEW_TEACHER);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    createdUserIds.push(created.data.id);
    expect(created.data).toMatchObject({
      name: NEW_TEACHER.name,
      email: NEW_TEACHER.email,
      role: "teacher",
    });

    // acceptance: the new teacher can sign in to the teacher dashboard
    const login = await loginStaff(NEW_TEACHER.email, NEW_TEACHER.password);
    expect(login.ok).toBe(true);
    if (login.ok) expect(login.data.user.name).toBe(NEW_TEACHER.name);
  });

  it("sets and clears a teacher portrait photo (admin only)", async () => {
    const created = await createTeacher("admin", {
      name: "Photo Case",
      email: `photo-${randomUUID().slice(0, 8)}@brightpath.test`,
      password: "PhotoPass123!",
    });
    if (!created.ok) throw new Error("setup create failed");
    createdUserIds.push(created.data.id);
    expect(created.data.photoUrl).toBeNull();

    const photo = "/media/123e4567-e89b-42d3-a456-426614174000.webp";
    const denied = await updateTeacherPhoto("teacher", created.data.id, photo);
    expect(denied).toMatchObject({ ok: false, status: 403 });

    const saved = await updateTeacherPhoto("admin", created.data.id, photo);
    expect(saved.ok).toBe(true);
    if (saved.ok) expect(saved.data.photoUrl).toBe(photo);

    const listed = await listTeachers("admin");
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.data.find((a) => a.id === created.data.id)?.photoUrl).toBe(photo);
    }

    const cleared = await updateTeacherPhoto("admin", created.data.id, null);
    expect(cleared.ok).toBe(true);
    if (cleared.ok) expect(cleared.data.photoUrl).toBeNull();
  });

  it("edits a teacher's name and email, and the new email signs in", async () => {
    const created = await createTeacher("admin", {
      name: "Old Name",
      email: `edit-${randomUUID().slice(0, 8)}@brightpath.test`,
      password: "EditPass123!",
    });
    if (!created.ok) throw new Error("setup create failed");
    createdUserIds.push(created.data.id);

    const newEmail = `edited-${randomUUID().slice(0, 8)}@brightpath.test`;
    const updated = await updateTeacherProfile("admin", created.data.id, {
      name: "New Name",
      email: newEmail,
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.data).toMatchObject({ name: "New Name", email: newEmail });

    const listed = await listTeachers("admin");
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.data.find((a) => a.id === created.data.id)).toMatchObject({
        name: "New Name",
        email: newEmail,
      });
    }

    // the old address no longer signs in; the new one does
    expect((await loginStaff(created.data.email, "EditPass123!")).ok).toBe(false);
    const login = await loginStaff(newEmail, "EditPass123!");
    expect(login.ok).toBe(true);
    if (login.ok) expect(login.data.user.name).toBe("New Name");
  });

  it("validates staff detail edits: duplicates 409, bad values 400, unknown 404", async () => {
    const created = await createTeacher("admin", {
      name: "Edit Cases",
      email: `edit-cases-${randomUUID().slice(0, 8)}@brightpath.test`,
      password: "EditPass123!",
    });
    if (!created.ok) throw new Error("setup create failed");
    createdUserIds.push(created.data.id);

    const duplicate = await updateTeacherProfile("admin", created.data.id, {
      email: ADMIN.email,
    });
    expect(duplicate).toMatchObject({ ok: false, status: 409 });

    const badEmail = await updateTeacherProfile("admin", created.data.id, {
      email: "not-an-email",
    });
    expect(badEmail).toMatchObject({ ok: false, status: 400 });

    const badName = await updateTeacherProfile("admin", created.data.id, { name: "  " });
    expect(badName).toMatchObject({ ok: false, status: 400 });

    const nothing = await updateTeacherProfile("admin", created.data.id, {});
    expect(nothing).toMatchObject({ ok: false, status: 400 });

    const unknown = await updateTeacherProfile("admin", "ghost-id", { name: "Ghost" });
    expect(unknown).toMatchObject({ ok: false, status: 404 });

    // the same email re-saved on the same account is not a duplicate clash
    const same = await updateTeacherProfile("admin", created.data.id, {
      email: created.data.email,
      name: created.data.name,
    });
    expect(same.ok).toBe(true);
  });

  it("rejects duplicate emails with 409", async () => {
    const result = await createTeacher("admin", {
      name: "Clone",
      email: NEW_TEACHER.email,
      password: "SomePass123!",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(409);
  });

  it("validates name, email and password shapes with 400", async () => {
    const badName = await createTeacher("admin", { name: "", email: "a@b.co", password: "SomePass123!" });
    expect(badName.ok).toBe(false);
    if (!badName.ok) expect(badName.status).toBe(400);
    const badEmail = await createTeacher("admin", { name: "X", email: "not-an-email", password: "SomePass123!" });
    expect(badEmail.ok).toBe(false);
    if (!badEmail.ok) expect(badEmail.status).toBe(400);
    const badPassword = await createTeacher("admin", { name: "X", email: "x@b.co", password: "short" });
    expect(badPassword.ok).toBe(false);
    if (!badPassword.ok) expect(badPassword.status).toBe(400);
  });

  it("resets a password: old one stops working, new one signs in", async () => {
    const created = await createTeacher("admin", {
      name: "Reset Case",
      email: `reset-${randomUUID().slice(0, 8)}@brightpath.test`,
      password: "OldPassword1!",
    });
    if (!created.ok) throw new Error("setup create failed");
    createdUserIds.push(created.data.id);

    // sanity: old password works before the reset
    expect((await loginStaff(created.data.email, "OldPassword1!")).ok).toBe(true);

    const reset = await resetPassword("admin", created.data.id, "NewPassword1!");
    expect(reset.ok).toBe(true);

    // acceptance: old password is now invalid
    const oldLogin = await loginStaff(created.data.email, "OldPassword1!");
    expect(oldLogin).toMatchObject({ ok: false, status: 401 });

    // new password signs in
    const newLogin = await loginStaff(created.data.email, "NewPassword1!");
    expect(newLogin.ok).toBe(true);
  });

  it("rejects resetting an unknown account with 404 and weak passwords with 400", async () => {
    const unknown = await resetPassword("admin", "ghost-id", "Whatever123");
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.status).toBe(404);
    const missingId = await resetPassword("admin", undefined, "Whatever123");
    expect(missingId.ok).toBe(false);
    if (!missingId.ok) expect(missingId.status).toBe(400);
    const weak = await resetPassword("admin", "x", "short");
    expect(weak.ok).toBe(false);
    if (!weak.ok) expect(weak.status).toBe(400);
  });
});
