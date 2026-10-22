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

// Preset content packs (T1.5/T4.3). All pictures are self-drawn SVGs in
// public/gallery, so there is no licence risk (PRD F4, ATTRIBUTION later).
type SeedOption = { imageUrl: string; promptEn: string; promptMs: string; isCorrect?: boolean };
type SeedGroup = { promptEn: string; promptMs: string; imageUrl: string; options: SeedOption[] };
type SeedPack = { titleEn: string; titleMs: string; groups: SeedGroup[] };

const PAIRING_PACKS: SeedPack[] = [
  {
    titleEn: "Find the Same Picture",
    titleMs: "Cari Gambar yang Sama",
    groups: [
      {
        promptEn: "cat",
        promptMs: "kucing",
        imageUrl: "/gallery/cat.svg",
        options: [
          { imageUrl: "/gallery/dog.svg", promptEn: "dog", promptMs: "anjing" },
          { imageUrl: "/gallery/cat.svg", promptEn: "cat", promptMs: "kucing", isCorrect: true },
          { imageUrl: "/gallery/fish.svg", promptEn: "fish", promptMs: "ikan" },
        ],
      },
      {
        promptEn: "apple",
        promptMs: "epal",
        imageUrl: "/gallery/apple.svg",
        options: [
          { imageUrl: "/gallery/apple.svg", promptEn: "apple", promptMs: "epal", isCorrect: true },
          { imageUrl: "/gallery/ball.svg", promptEn: "ball", promptMs: "bola" },
          { imageUrl: "/gallery/star.svg", promptEn: "star", promptMs: "bintang" },
        ],
      },
      {
        promptEn: "ball",
        promptMs: "bola",
        imageUrl: "/gallery/ball.svg",
        options: [
          { imageUrl: "/gallery/sun.svg", promptEn: "sun", promptMs: "matahari" },
          { imageUrl: "/gallery/ball.svg", promptEn: "ball", promptMs: "bola", isCorrect: true },
          { imageUrl: "/gallery/car.svg", promptEn: "car", promptMs: "kereta" },
        ],
      },
      {
        promptEn: "fish",
        promptMs: "ikan",
        imageUrl: "/gallery/fish.svg",
        options: [
          { imageUrl: "/gallery/fish.svg", promptEn: "fish", promptMs: "ikan", isCorrect: true },
          { imageUrl: "/gallery/flower.svg", promptEn: "flower", promptMs: "bunga" },
          { imageUrl: "/gallery/cat.svg", promptEn: "cat", promptMs: "kucing" },
        ],
      },
    ],
  },
  {
    titleEn: "Shapes Everywhere",
    titleMs: "Bentuk di Mana-mana",
    groups: [
      {
        promptEn: "circle",
        promptMs: "bulatan",
        imageUrl: "/gallery/circle.svg",
        options: [
          { imageUrl: "/gallery/square.svg", promptEn: "square", promptMs: "segi empat" },
          { imageUrl: "/gallery/triangle.svg", promptEn: "triangle", promptMs: "segi tiga" },
          { imageUrl: "/gallery/circle.svg", promptEn: "circle", promptMs: "bulatan", isCorrect: true },
        ],
      },
      {
        promptEn: "square",
        promptMs: "segi empat",
        imageUrl: "/gallery/square.svg",
        options: [
          { imageUrl: "/gallery/square.svg", promptEn: "square", promptMs: "segi empat", isCorrect: true },
          { imageUrl: "/gallery/circle.svg", promptEn: "circle", promptMs: "bulatan" },
          { imageUrl: "/gallery/triangle.svg", promptEn: "triangle", promptMs: "segi tiga" },
        ],
      },
      {
        promptEn: "triangle",
        promptMs: "segi tiga",
        imageUrl: "/gallery/triangle.svg",
        options: [
          { imageUrl: "/gallery/circle.svg", promptEn: "circle", promptMs: "bulatan" },
          { imageUrl: "/gallery/triangle.svg", promptEn: "triangle", promptMs: "segi tiga", isCorrect: true },
          { imageUrl: "/gallery/square.svg", promptEn: "square", promptMs: "segi empat" },
        ],
      },
    ],
  },
];

async function ensureActivity(pack: SeedPack) {
  const existing = await prisma.activity.findFirst({
    where: { titleEn: pack.titleEn, source: "PRESET" },
  });
  if (existing) return existing;

  const activity = await prisma.activity.create({
    data: {
      titleEn: pack.titleEn,
      titleMs: pack.titleMs,
      engineType: "PAIRING",
      source: "PRESET",
      revision: 1,
    },
  });

  let order = 0;
  for (const [groupIndex, group] of pack.groups.entries()) {
    const groupId = String(groupIndex + 1);
    await prisma.activityItem.create({
      data: {
        activityId: activity.id,
        kind: "PROMPT",
        groupId,
        order: order++,
        promptEn: group.promptEn,
        promptMs: group.promptMs,
        imageUrl: group.imageUrl,
      },
    });
    for (const option of group.options) {
      await prisma.activityItem.create({
        data: {
          activityId: activity.id,
          kind: "OPTION",
          groupId,
          order: order++,
          promptEn: option.promptEn,
          promptMs: option.promptMs,
          imageUrl: option.imageUrl,
          answerValue: option.promptEn,
          isCorrect: option.isCorrect ?? false,
        },
      });
    }
  }
  return activity;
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

  // Preset pairing content + assignments so the student flow is demoable
  // before teacher-side assignment (T8.1) exists.
  const activities = [];
  for (const pack of PAIRING_PACKS) {
    activities.push(await ensureActivity(pack));
  }

  const students = await prisma.student.findMany({ where: { deletedAt: null } });
  for (const activity of activities) {
    for (const student of students) {
      const existing = await prisma.assignment.findFirst({
        where: { activityId: activity.id, studentId: student.id },
      });
      if (existing) continue;
      await prisma.assignment.create({
        data: { activityId: activity.id, studentId: student.id, difficulty: "NORMAL" },
      });
    }
  }

  // Summary (smoke check)
  const users = await prisma.user.count();
  const classes = await prisma.class.count();
  const studentCount = await prisma.student.count();
  const assignmentCount = await prisma.assignment.count();

  console.log("Seed complete (all data fictional):");
  console.log(`  users: ${users} (admin=${admin.email}, teachers=${teacher1.email}, ${teacher2.email})`);
  console.log(`  classes: ${classes} (${sunflower.classCode}, ${rainbow.classCode})`);
  console.log(`  students: ${studentCount}`);
  console.log(`  activities: ${activities.length} (pairing packs, revision 1)`);
  console.log(`  assignments: ${assignmentCount}`);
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
