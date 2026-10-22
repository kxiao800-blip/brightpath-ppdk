import { prisma } from "@/lib/db";
import { isUniqueViolation, type ServiceResult } from "@/lib/services/binding";

/**
 * Class management service (T2.2, PRD F11): list classes and create a class
 * with a system-generated unique class code.
 *
 * Only admins may create classes (teachers get 403). The class code is the
 * entry ticket to the binding flow (PRD F1) — 6 characters from a
 * confusion-safe alphabet (no I/O/0/1), retried on collision because the
 * Neon HTTP driver forbids upserts (find-then-create everywhere).
 */

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 5;
const MAX_NAME_LENGTH = 60;

export interface ClassSummary {
  id: string;
  name: string;
  classCode: string;
  studentCount: number;
}

interface ClassWithCount {
  id: string;
  name: string;
  classCode: string;
  _count: { students: number };
}

function toSummary(klass: ClassWithCount): ClassSummary {
  return {
    id: klass.id,
    name: klass.name,
    classCode: klass.classCode,
    studentCount: klass._count.students,
  };
}

function generateClassCode(): string {
  let code = "";
  const random = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[random[i] % CODE_ALPHABET.length];
  }
  return code;
}

/** List all classes with their student counts (any staff role). */
export async function listClasses(): Promise<ServiceResult<ClassSummary[]>> {
  const classes = await prisma.class.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { students: true } } },
  });
  return { ok: true, data: classes.map(toSummary) };
}

/** Create a class with a system-generated unique code (admin only, T2.2). */
export async function createClass(
  actorRole: "teacher" | "admin",
  name: string | undefined,
): Promise<ServiceResult<ClassSummary>> {
  if (actorRole !== "admin") {
    return { ok: false, status: 403, error: "Only admins can create classes" };
  }
  const trimmed = name?.trim();
  if (!trimmed || trimmed.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Class name is required (max ${MAX_NAME_LENGTH} characters)`,
    };
  }

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const classCode = generateClassCode();
    const existing = await prisma.class.findUnique({ where: { classCode } });
    if (existing) continue;
    try {
      // No `include` here: relation counts after create would run inside a
      // transaction, which the Neon HTTP driver does not support. A brand-new
      // class always has zero students.
      const created = await prisma.class.create({
        data: { name: trimmed, classCode },
      });
      return {
        ok: true,
        data: {
          id: created.id,
          name: created.name,
          classCode: created.classCode,
          studentCount: 0,
        },
      };
    } catch (error) {
      if (isUniqueViolation(error)) continue; // collision race -> new code
      throw error;
    }
  }
  return {
    ok: false,
    status: 500,
    error: "Could not generate a unique class code, please retry",
  };
}
