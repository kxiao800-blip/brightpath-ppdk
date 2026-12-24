import { packRows } from "./pack-rows";
/**
 * Seed script - fictional data only (PRD §1 compliance baseline: no real
 * children's personal data during development/testing).
 *
 * Idempotent: safe to run repeatedly. Preset activity *content* lives in
 * database/preset-packs.ts so the one-off refresh script uses the same source.
 * All passwords are development-only test credentials.
 */
import bcrypt from "bcryptjs";
import { closeDatabase, repo } from "../src/lib/repositories";
import { CONTENT_PACKS, type SeedPack } from "./preset-packs";

const TEST_PASSWORD = "Test1234!"; // dev/test only, never used in production

async function ensureUser(data: {
  email: string;
  staffId: string;
  name: string;
  role: "ADMIN" | "TEACHER";
}) {
  const existing = await repo.user.findUnique({ where: { email: data.email } });
  if (existing) return existing;
  return repo.user.create({
    data: { ...data, passwordHash: bcrypt.hashSync(TEST_PASSWORD, 10) },
  });
}

async function ensureClass(data: { name: string; classCode: string }) {
  const existing = await repo.learningClass.findUnique({
    where: { classCode: data.classCode },
  });
  if (existing) return existing;
  return repo.learningClass.create({ data });
}

async function ensureActivity(pack: SeedPack) {
  const existing = await repo.learningActivity.findFirst({
    where: { titleEn: pack.titleEn, source: "PRESET" },
  });
  if (existing) return existing;

  const activity = await repo.learningActivity.create({
    data: {
      titleEn: pack.titleEn,
      titleMs: pack.titleMs,
      engineType: pack.engineType,
      category: pack.category,
      source: "PRESET",
      revision: 1,
    },
  });

  for (const item of packRows(pack)) {
    await repo.activityItem.create({ data: { activityId: activity.id, ...item } });
  }
  return activity;
}

async function main() {
  // Accounts (fictional)
  const admin = await ensureUser({
    email: "admin@brightpath.test",
    staffId: "ADM001",
    name: "Center Admin",
    role: "ADMIN",
  });

  const teacher1 = await ensureUser({
    email: "farah@brightpath.test",
    staffId: "TCH001",
    name: "Ms. Farah",
    role: "TEACHER",
  });

  const teacher2 = await ensureUser({
    email: "tan@brightpath.test",
    staffId: "TCH002",
    name: "Mr. Tan",
    role: "TEACHER",
  });

  // Classes (unique class codes, fictional)
  const sunflower = await ensureClass({ name: "Sunflower Class", classCode: "SUN2026" });
  const rainbow = await ensureClass({ name: "Rainbow Class", classCode: "RAIN2026" });

  // Admin assigns the demo teacher to both seeded classes (F11 role split).
  for (const klass of [sunflower, rainbow]) {
    if (klass.teacherId !== teacher1.id) {
      await repo.learningClass.update({
        where: { id: klass.id },
        data: { teacherId: teacher1.id },
      });
    }
  }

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
    const existing = await repo.student.findFirst({
      where: { displayName: s.displayName, classId: cls.id },
    });
    if (!existing) {
      await repo.student.create({
        data: { displayName: s.displayName, avatar: s.avatar, classId: cls.id },
      });
    }
  }

  // Preset content + assignments so the student flow is demoable before
  // teacher-side assignment (T8.1) exists.
  const activities = [];
  for (const pack of CONTENT_PACKS) {
    activities.push(await ensureActivity(pack));
  }

  const students = await repo.student.findMany({ where: { deletedAt: null } });
  for (const activity of activities) {
    for (const student of students) {
      const existing = await repo.assignment.findFirst({
        where: { activityId: activity.id, studentId: student.id },
      });
      if (existing) continue;
      await repo.assignment.create({
        data: { activityId: activity.id, studentId: student.id, difficulty: "NORMAL" },
      });
    }
  }

  // Summary (smoke check)
  const users = await repo.user.count();
  const classes = await repo.learningClass.count();
  const studentCount = await repo.student.count();
  const assignmentCount = await repo.assignment.count();

  console.log("Seed complete (all data fictional):");
  console.log(`  users: ${users} (admin=${admin.email}, teachers=${teacher1.email}, ${teacher2.email})`);
  console.log(`  classes: ${classes} (${sunflower.classCode}, ${rainbow.classCode})`);
  console.log(`  students: ${studentCount}`);
  console.log(`  activities: ${activities.length} (preset packs)`);
  console.log(`  assignments: ${assignmentCount}`);
  console.log(`  dev test password for all accounts: ${TEST_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(closeDatabase);
