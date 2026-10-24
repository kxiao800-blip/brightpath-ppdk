import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import type { ServiceResult } from "@/lib/services/binding";
import {
  canAccessStudent,
  type StaffActor,
} from "@/lib/services/class-access";

/**
 * Device unbinding, two modes (T8.3, PRD F9).
 *
 * SAFE  — the teacher is guided to let the child go online once first so any
 *         queued runs upload. If the teacher chooses to skip that wait, they
 *         must explicitly acknowledge the loss warning.
 * FORCE — for a lost/damaged tablet: the teacher re-enters their password and
 *         confirms the irreversible warning. The binding is invalidated
 *         server-side immediately; the old device token can no longer resolve
 *         a session or upload results.
 *
 * In both modes only the DeviceBinding row changes. Assignments, results and
 * bests are never deleted: a new device binds later and the star history
 * remains (acceptance: history/stars fully preserved).
 */

export type UnbindMode = "SAFE" | "FORCE";

export interface UnbindInput {
  studentId?: string;
  mode?: string;
  /** FORCE only: the signed-in teacher's own password (second factor). */
  password?: string;
  /** Both modes: explicit acknowledgement when queued work may be lost. */
  acknowledgeLoss?: boolean;
  /** SAFE only: teacher chose not to wait for the device to sync. */
  skipSync?: boolean;
}

export interface UnbindResult {
  studentId: string;
  mode: UnbindMode;
  unboundAt: string;
  historyPreserved: true;
}

export async function unbindStudentDevice(
  input: UnbindInput,
  actor: StaffActor,
): Promise<ServiceResult<UnbindResult>> {
  const studentId = input.studentId?.trim();
  if (!studentId) {
    return { ok: false, status: 400, error: "studentId is required" };
  }
  if (!(await canAccessStudent(actor, studentId))) {
    return { ok: false, status: 403, error: "This student is not in your class" };
  }

  const mode = input.mode === "FORCE" ? "FORCE" : input.mode === "SAFE" ? "SAFE" : null;
  if (!mode) {
    return { ok: false, status: 400, error: "mode must be SAFE or FORCE" };
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true },
  });
  if (!student) {
    return { ok: false, status: 404, error: "Student not found" };
  }

  const binding = await prisma.deviceBinding.findFirst({
    where: { studentId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!binding) {
    return { ok: false, status: 404, error: "This student has no device bound" };
  }

  if (mode === "FORCE") {
    if (!input.password) {
      return { ok: false, status: 400, error: "Teacher password is required" };
    }
    if (input.acknowledgeLoss !== true) {
      return {
        ok: false,
        status: 400,
        error: "Confirm that this cannot be undone",
      };
    }
    const staff = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { passwordHash: true },
    });
    const passwordOk =
      staff !== null && (await bcrypt.compare(input.password, staff.passwordHash));
    if (!passwordOk) {
      return { ok: false, status: 401, error: "Teacher password is incorrect" };
    }
  } else if (input.skipSync === true && input.acknowledgeLoss !== true) {
    // Safe mode, but the teacher skipped the "let the child sync first" step.
    return {
      ok: false,
      status: 400,
      error: "Unsynced work on this tablet will be lost. Confirm to continue.",
    };
  }

  const unboundAt = new Date();
  await prisma.deviceBinding.update({
    where: { id: binding.id },
    data: { status: "UNBOUND", unboundAt },
  });

  return {
    ok: true,
    data: {
      studentId,
      mode,
      unboundAt: unboundAt.toISOString(),
      historyPreserved: true,
    },
  };
}
