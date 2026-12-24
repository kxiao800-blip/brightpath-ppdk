import bcrypt from "bcryptjs";
import { isUniqueViolation, repo } from "@/lib/repositories";
import { isPhotoUrlOrNull } from "@/lib/image-upload";
import type { ServiceResult } from "@/lib/services/binding";

/**
 * Teacher account management (T2.4, PRD F11) — admin only:
 * list accounts, create teacher accounts, reset passwords and set the staff
 * portrait photo. A reset replaces the stored bcrypt hash, so the old
 * password stops working immediately.
 */

const BCRYPT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;
const MAX_NAME_LENGTH = 60;
const STAFF_ID_PATTERN = /^[A-Z0-9-]{3,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface TeacherAccount {
  id: string;
  name: string;
  email: string;
  staffId: string | null;
  photoUrl: string | null;
  role: "teacher" | "admin";
}

const CLASH = "An account with this email or staff ID already exists";

/** Upper-cased staff ID, null when left empty, undefined when malformed. */
function parseStaffId(value: string | null | undefined): string | null | undefined {
  const staffId = value?.trim().toUpperCase();
  if (!staffId) return null;
  return STAFF_ID_PATTERN.test(staffId) ? staffId : undefined;
}

const BAD_STAFF_ID = "Staff ID must be 3-20 letters, numbers or dashes";

function toAccount(user: {
  id: string;
  name: string;
  email: string;
  staffId: string | null;
  photoUrl: string | null;
  role: "TEACHER" | "ADMIN";
}): TeacherAccount {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    staffId: user.staffId,
    photoUrl: user.photoUrl,
    role: user.role === "ADMIN" ? "admin" : "teacher",
  };
}

/** List all staff accounts (admin only). */
export async function listTeachers(
  actorRole: "teacher" | "admin",
): Promise<ServiceResult<TeacherAccount[]>> {
  if (actorRole !== "admin") {
    return { ok: false, status: 403, error: "Only admins can manage teacher accounts" };
  }
  const users = await repo.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, staffId: true, photoUrl: true, role: true },
  });
  return { ok: true, data: users.map(toAccount) };
}

/** Create a teacher account (admin only); email must be unique. */
export async function createTeacher(
  actorRole: "teacher" | "admin",
  input: {
    name?: string;
    email?: string;
    staffId?: string | null;
    password?: string;
    photoUrl?: string | null;
  },
): Promise<ServiceResult<TeacherAccount>> {
  if (actorRole !== "admin") {
    return { ok: false, status: 403, error: "Only admins can manage teacher accounts" };
  }
  const name = input.name?.trim();
  const email = input.email?.trim().toLowerCase();
  if (!name || name.length > MAX_NAME_LENGTH) {
    return { ok: false, status: 400, error: `Name is required (max ${MAX_NAME_LENGTH} characters)` };
  }
  if (!email || !EMAIL_PATTERN.test(email)) {
    return { ok: false, status: 400, error: "A valid email address is required" };
  }
  const staffId = parseStaffId(input.staffId);
  if (staffId === undefined) return { ok: false, status: 400, error: BAD_STAFF_ID };
  if (!input.password || input.password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    };
  }
  const photoUrl = input.photoUrl ?? null;
  if (!isPhotoUrlOrNull(photoUrl)) {
    return { ok: false, status: 400, error: "Photo must be an uploaded picture" };
  }

  const existing = await repo.user.findUnique({ where: { email } });
  if (existing) {
    return { ok: false, status: 409, error: CLASH };
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    const user = await repo.user.create({
      data: { name, email, staffId, passwordHash, photoUrl, role: "TEACHER" },
      select: { id: true, name: true, email: true, staffId: true, photoUrl: true, role: true },
    });
    return { ok: true, data: toAccount(user) };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, status: 409, error: CLASH };
    }
    throw error;
  }
}

/** Reset a password (admin only): the old password stops working at once. */
export async function resetPassword(
  actorRole: "teacher" | "admin",
  userId: string | undefined,
  newPassword: string | undefined,
): Promise<ServiceResult<{ id: string }>> {
  if (actorRole !== "admin") {
    return { ok: false, status: 403, error: "Only admins can manage teacher accounts" };
  }
  const id = userId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "userId is required" };
  }
  if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    };
  }

  const user = await repo.user.findUnique({ where: { id } });
  if (!user) {
    return { ok: false, status: 404, error: "Account not found" };
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await repo.user.update({ where: { id: user.id }, data: { passwordHash } });
  return { ok: true, data: { id: user.id } };
}

/**
 * Update a staff profile (admin only): display name, email and/or staff ID. Changing
 * the email changes the sign-in address; the current session stays valid
 * because the JWT is not reissued here.
 */
export async function updateTeacherProfile(
  actorRole: "teacher" | "admin",
  userId: string | undefined,
  input: { name?: string; email?: string; staffId?: string | null },
): Promise<ServiceResult<TeacherAccount>> {
  if (actorRole !== "admin") {
    return { ok: false, status: 403, error: "Only admins can manage teacher accounts" };
  }
  const id = userId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "userId is required" };
  }

  const data: { name?: string; email?: string; staffId?: string | null } = {};
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name || name.length > MAX_NAME_LENGTH) {
      return {
        ok: false,
        status: 400,
        error: `Name is required (max ${MAX_NAME_LENGTH} characters)`,
      };
    }
    data.name = name;
  }
  if (input.email !== undefined) {
    const email = input.email.trim().toLowerCase();
    if (!email || !EMAIL_PATTERN.test(email)) {
      return { ok: false, status: 400, error: "A valid email address is required" };
    }
    data.email = email;
  }
  if (input.staffId !== undefined) {
    const staffId = parseStaffId(input.staffId);
    if (staffId === undefined) return { ok: false, status: 400, error: BAD_STAFF_ID };
    data.staffId = staffId;
  }
  if (Object.keys(data).length === 0) {
    return { ok: false, status: 400, error: "Nothing to update" };
  }

  const user = await repo.user.findUnique({ where: { id } });
  if (!user) {
    return { ok: false, status: 404, error: "Account not found" };
  }

  if (data.email && data.email !== user.email) {
    const clash = await repo.user.findUnique({ where: { email: data.email } });
    if (clash) {
      return { ok: false, status: 409, error: CLASH };
    }
  }

  try {
    const updated = await repo.user.update({
      where: { id: user.id },
      data,
      select: { id: true, name: true, email: true, staffId: true, photoUrl: true, role: true },
    });
    return { ok: true, data: toAccount(updated) };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, status: 409, error: CLASH };
    }
    throw error;
  }
}

/** Set or clear a staff portrait photo (admin only). */
export async function updateTeacherPhoto(
  actorRole: "teacher" | "admin",
  userId: string | undefined,
  photoUrl: string | null | undefined,
): Promise<ServiceResult<{ id: string; photoUrl: string | null }>> {
  if (actorRole !== "admin") {
    return { ok: false, status: 403, error: "Only admins can manage teacher accounts" };
  }
  const id = userId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "userId is required" };
  }
  if (photoUrl === undefined || !isPhotoUrlOrNull(photoUrl)) {
    return { ok: false, status: 400, error: "Photo must be an uploaded picture" };
  }

  const user = await repo.user.findUnique({ where: { id }, select: { id: true } });
  if (!user) {
    return { ok: false, status: 404, error: "Account not found" };
  }

  await repo.user.update({ where: { id: user.id }, data: { photoUrl } });
  return { ok: true, data: { id: user.id, photoUrl } };
}
