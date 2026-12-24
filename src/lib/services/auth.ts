import bcrypt from "bcryptjs";
import { repo } from "@/lib/repositories";
import type { User } from "@/lib/entities";
import { signStaffSession, STAFF_SESSION_TTL_SECONDS } from "@/lib/jwt";
import type { ServiceResult } from "@/lib/services/binding";

/**
 * Checks a staff member's own credentials. The identifier is an email address
 * or a staff ID (A1 §1.3.1). Returns null for any mismatch, so callers cannot
 * reveal whether the account or the password was wrong.
 */
export async function verifyStaff(
  identifier: string | undefined,
  password: string | undefined,
): Promise<User | null> {
  const value = identifier?.trim();
  if (!value || !password) return null;
  const user = await repo.user.findFirst({
    where: value.includes("@")
      ? { email: value.toLowerCase() }
      : { staffId: value.toUpperCase() },
  });
  return user && (await bcrypt.compare(password, user.passwordHash)) ? user : null;
}

/**
 * Staff (teacher/admin) login (PRD F2 adult gate, T2.1 core): email or staff
 * ID + password -> staff JWT. Wrong credentials return 401 and no token.
 */
export async function loginStaff(
  identifier: string | undefined,
  password: string | undefined,
): Promise<
  ServiceResult<{
    token: string;
    expiresAt: number;
    user: { name: string; role: "teacher" | "admin"; photoUrl: string | null };
  }>
> {
  if (!identifier?.trim() || !password) {
    return { ok: false, status: 400, error: "Email or staff ID and password are required" };
  }

  const user = await verifyStaff(identifier, password);
  if (!user) {
    return { ok: false, status: 401, error: "Invalid sign-in details" };
  }

  const role: "teacher" | "admin" = user.role === "ADMIN" ? "admin" : "teacher";
  const token = await signStaffSession({ userId: user.id, email: user.email, role });

  return {
    ok: true,
    data: {
      token,
      expiresAt: Date.now() + STAFF_SESSION_TTL_SECONDS * 1000,
      user: { name: user.name, role, photoUrl: user.photoUrl },
    },
  };
}
