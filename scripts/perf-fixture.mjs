import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/db";
import { signStudentSession } from "../src/lib/jwt";
import { sha256Hex } from "../src/lib/api-helpers";

/**
 * T9.2 performance fixture: one throwaway class/student/binding and two
 * assignments (PAIRING + COUNTING) so the browser sampler can tap real
 * content. Run with `npx tsx --env-file=.env scripts/perf-fixture.mjs`,
 * clean up with `... perf-fixture.mjs --clean`.
 */

const NAME = "Perf Sampling Class";
const STUDENT = "Perf Sampling Kid";
const BIND_STUDENT = "Perf Bind Kid";
const DEVICE_TOKEN = "perf-sampling-device-token";

async function cleanup() {
  const klass = await prisma.class.findFirst({ where: { name: NAME } });
  if (!klass) {
    console.log(JSON.stringify({ cleaned: false }));
    return;
  }
  const students = await prisma.student.findMany({ where: { classId: klass.id } });
  const ids = students.map((s) => s.id);
  if (ids.length > 0) {
    await prisma.assignmentBest.deleteMany({ where: { studentId: { in: ids } } });
    await prisma.activityResult.deleteMany({ where: { studentId: { in: ids } } });
    await prisma.assignment.deleteMany({ where: { studentId: { in: ids } } });
    await prisma.deviceBinding.deleteMany({ where: { studentId: { in: ids } } });
    await prisma.student.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.class.deleteMany({ where: { id: klass.id } });
  console.log(JSON.stringify({ cleaned: true, students: ids.length }));
}

async function setup() {
  const pairing = await prisma.activity.findFirst({
    where: { engineType: "PAIRING", deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, titleEn: true },
  });
  const counting = await prisma.activity.findFirst({
    where: { engineType: "COUNTING", deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, titleEn: true },
  });
  if (!pairing || !counting) {
    throw new Error("Seed data missing: run npm.cmd run db:seed first");
  }

  await cleanup();

  const klass = await prisma.class.create({
    data: { name: NAME, classCode: `PRF${Date.now().toString(36).slice(-3).toUpperCase()}` },
  });
  const student = await prisma.student.create({
    data: { displayName: STUDENT, avatar: "cat", classId: klass.id },
  });
  // Second, unbound child so the T9.4 browser check can run the binding flow.
  const bindStudent = await prisma.student.create({
    data: { displayName: BIND_STUDENT, avatar: "fox", classId: klass.id },
  });
  const binding = await prisma.deviceBinding.create({
    data: { studentId: student.id, tokenHash: sha256Hex(DEVICE_TOKEN) },
  });

  const pairingAssignment = await prisma.assignment.create({
    data: { activityId: pairing.id, studentId: student.id, difficulty: "NORMAL" },
  });
  const countingAssignment = await prisma.assignment.create({
    data: { activityId: counting.id, studentId: student.id, difficulty: "NORMAL" },
  });

  const token = await signStudentSession({
    studentId: student.id,
    bindingId: binding.id,
  });

  console.log(
    JSON.stringify(
      {
        classId: klass.id,
        classCode: klass.classCode,
        studentId: student.id,
        bindStudentId: bindStudent.id,
        bindStudentName: BIND_STUDENT,
        bindingId: binding.id,
        deviceToken: DEVICE_TOKEN,
        pairingActivity: pairing.titleEn,
        pairingAssignmentId: pairingAssignment.id,
        countingActivity: counting.titleEn,
        countingAssignmentId: countingAssignment.id,
        session: {
          token,
          expiresAt: Date.now() + 12 * 60 * 60 * 1000,
          student: { displayName: STUDENT, avatar: "cat" },
        },
        nonce: randomUUID(),
      },
      null,
      2,
    ),
  );
}

const run = process.argv.includes("--clean") ? cleanup : setup;
run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
