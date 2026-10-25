import { prisma } from "@/lib/db";
import { sha256Hex } from "@/lib/api-helpers";
import { loginStaff } from "@/lib/services/auth";
import { resolveStudentSession, type ServiceResult } from "@/lib/services/binding";
import { canAccessStudent, type StaffActor } from "@/lib/services/class-access";

/**
 * Child-device sign out ("leave this tablet", PRD F1/F9 extension).
 *
 * A grown-up proves they are staff with their own email and password, then
 * the active DeviceBinding is released server-side. The tablet falls back to
 * the entry screen and the next child needs the class code again.
 *
 * Only the binding row changes: assignments, stars, results and binding
 * history stay intact, so the same child can bind again without losing work.
 */

export interface ExitResult {
  studentId: string;
  unboundAt: string;
  historyPreserved: true;
}

export async function exitStudentDevice(input: {
  deviceToken?: string;
  email?: string;
  password?: string;
}): Promise<ServiceResult<ExitResult>> {
  const token = input.deviceToken?.trim();
  if (!token) {
    return { ok: false, status: 400, error: "This tablet is not bound yet" };
  }

  const session = await resolveStudentSession(sha256Hex(token));
  if (!session.ok) {
    return { ok: false, status: 401, error: "This tablet is not bound" };
  }

  const email = input.email?.trim().toLowerCase();
  if (!email || !input.password) {
    return { ok: false, status: 400, error: "Teacher email and password are required" };
  }

  const login = await loginStaff(email, input.password);
  if (!login.ok) {
    return { ok: false, status: 401, error: "Teacher email or password is incorrect" };
  }

  const staff = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  });
  if (!staff) {
    return { ok: false, status: 401, error: "Teacher email or password is incorrect" };
  }

  const actor: StaffActor = {
    role: staff.role === "ADMIN" ? "admin" : "teacher",
    userId: staff.id,
  };
  if (!(await canAccessStudent(actor, session.data.studentId))) {
    return { ok: false, status: 403, error: "This child is not in your class" };
  }

  const unboundAt = new Date();
  await prisma.deviceBinding.update({
    where: { id: session.data.bindingId },
    data: { status: "UNBOUND", unboundAt },
  });

  return {
    ok: true,
    data: {
      studentId: session.data.studentId,
      unboundAt: unboundAt.toISOString(),
      historyPreserved: true,
    },
  };
}
