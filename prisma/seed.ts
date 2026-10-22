/**
 * Seed script - fictional data only (PRD §1 compliance baseline: no real
 * children's personal data during development/testing).
 *
 * Idempotent: safe to run repeatedly (upserts).
 * All passwords are development-only test credentials.
 */
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/db";

const TEST_PASSWORD = "Test1234!"; // dev/test only, never used in production

// HTTP-mode adapter (see src/lib/db.ts) does not support interactive
// transactions, and Prisma upsert() is one - so seeds use find + create.
async function ensureUser(data: {
  email: string;
  name: string;
  role: "ADMIN" | "TEACHER";
}) {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) return existing;
  return prisma.user.create({
    data: { ...data, passwordHash: bcrypt.hashSync(TEST_PASSWORD, 10) },
  });
}

async function ensureClass(data: { name: string; classCode: string }) {
  const existing = await prisma.class.findUnique({
    where: { classCode: data.classCode },
  });
  if (existing) return existing;
  return prisma.class.create({ data });
}

async function main() {
  // Accounts (fictional)
  const admin = await ensureUser({
    email: "admin@brightpath.test",
    name: "Center Admin",
    role: "ADMIN",
  });

  const teacher1 = await ensureUser({
    email: "farah@brightpath.test",
    name: "Ms. Farah",
    role: "TEACHER",
  });

  const teacher2 = await ensureUser({
    email: "tan@brightpath.test",
    name: "Mr. Tan",
    role: "TEACHER",
  });

  // Classes (unique class codes, fictional)
  const sunflower = await ensureClass({ name: "Sunflower Class", classCode: "SUN2026" });
  const rainbow = await ensureClass({ name: "Rainbow Class", classCode: "RAIN2026" });

  // Students (fictional names + preset avatar identifiers; data minimization)
  const seedStudents = [
    { displayName: "Adi", avatar: "cat", classCode: "SUN2026" },
    { displayName: "Maya", avatar: "fox", classCode: "SUN2026" },
    { displayName: "Dani", avatar: "panda", classCode: "SUN2026" },
    { displayName: "Lisa", avatar: "bunny", classCode: "SUN2026" },
    { displayName: "Ravi", avatar: "lion", classCode: "RAIN2026" },
    { displayName: "Nana", avatar: "owl", classCode: "RAIN2026" },
    { displayName: "Ben", avatar: "frog", classCode: "RAIN2026" },
    { displayName: "Cinta", avatar: "koala", classCode: "RAIN2026" },
  ];

  for (const s of seedStudents) {
    const cls = s.classCode === "SUN2026" ? sunflower : rainbow;
    const existing = await prisma.student.findFirst({
      where: { displayName: s.displayName, classId: cls.id },
    });
    if (!existing) {
      await prisma.student.create({
        data: { displayName: s.displayName, avatar: s.avatar, classId: cls.id },
      });
    }
  }

  // Summary (smoke check)
  const users = await prisma.user.count();
  const classes = await prisma.class.count();
  const students = await prisma.student.count();

  console.log("Seed complete (all data fictional):");
  console.log(`  users: ${users} (admin=${admin.email}, teachers=${teacher1.email}, ${teacher2.email})`);
  console.log(`  classes: ${classes} (${sunflower.classCode}, ${rainbow.classCode})`);
  console.log(`  students: ${students}`);
  console.log(`  dev test password for all accounts: ${TEST_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
