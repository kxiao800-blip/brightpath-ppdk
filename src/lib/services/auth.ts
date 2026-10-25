import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { signStaffSession, STAFF_SESSION_TTL_SECONDS } from "@/lib/jwt";
import type { ServiceResult } from "@/lib/services/binding";

/**
 * Staff (teacher/admin) login (PRD F2 adult gate, T2.1 core):
 * email + password -> staff JWT. Wrong credentials return 401 and no token.
 */
export async function loginStaff(
  email: string | undefined,
  password: string | undefined,
): Promise<
  ServiceResult<{
    token: string;
    expiresAt: number;
    user: { name: string; role: "teacher" | "admin"; photoUrl: string | null };
  }>
> {
  const normalized = email?.trim().toLowerCase();
  if (!normalized || !password) {
    return { ok: false, status: 400, error: "Email and password are required" };
  }

  const user = await prisma.user.findUnique({ where: { email: normalized } });
  const passwordOk =
    user !== null && (await bcrypt.compare(password, user.passwordHash));
  if (!passwordOk) {
    return { ok: false, status: 401, error: "Invalid email or password" };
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
