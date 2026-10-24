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

// Preset content packs (T1.5/T4.3/T6.2/T6.3/T6.5). All pictures are self-drawn
// SVGs in public/gallery, so there is no licence risk (PRD F4, ATTRIBUTION later).
//
// Engines:
//   PAIRING     — target picture + matching pictures
//   LISTEN_PICK — spoken word (TTS / prerecorded) + matching pictures
//   COUNTING    — repeated objects + numeric answers (count stored on the prompt)
//   PUZZLE      — one scene + no options; the child rebuilds it from pieces
type SeedOption = {
  imageUrl?: string;
  promptEn?: string;
  promptMs?: string;
  /** Numeric answer for counting options; defaults to promptEn. */
  value?: string;
  isCorrect?: boolean;
};
type SeedGroup = {
  promptEn: string;
  promptMs: string;
  imageUrl?: string;
  /** COUNTING only: how many objects to draw. */
  count?: number;
  options: SeedOption[];
};
type SeedEngineType = "PAIRING" | "LISTEN_PICK" | "COUNTING" | "PUZZLE";
type SeedPack = {
  titleEn: string;
  titleMs: string;
  engineType: SeedEngineType;
  groups: SeedGroup[];
};

const CONTENT_PACKS: SeedPack[] = [
  {
    titleEn: "Find the Same Picture",
    titleMs: "Cari Gambar yang Sama",
    engineType: "PAIRING",
    groups: [
      {
        promptEn: "cat",
        promptMs: "kucing",
        imageUrl: "/gallery/cat.jpg",
        options: [
          { imageUrl: "/gallery/dog.jpg", promptEn: "dog", promptMs: "anjing" },
          { imageUrl: "/gallery/cat.jpg", promptEn: "cat", promptMs: "kucing", isCorrect: true },
          { imageUrl: "/gallery/fish.jpg", promptEn: "fish", promptMs: "ikan" },
        ],
      },
      {
        promptEn: "apple",
        promptMs: "epal",
        imageUrl: "/gallery/apple.jpg",
        options: [
          { imageUrl: "/gallery/apple.jpg", promptEn: "apple", promptMs: "epal", isCorrect: true },
          { imageUrl: "/gallery/ball.jpg", promptEn: "ball", promptMs: "bola" },
          { imageUrl: "/gallery/star.png", promptEn: "star", promptMs: "bintang" },
        ],
      },
      {
        promptEn: "ball",
        promptMs: "bola",
        imageUrl: "/gallery/ball.jpg",
        options: [
          { imageUrl: "/gallery/sun.png", promptEn: "sun", promptMs: "matahari" },
          { imageUrl: "/gallery/ball.jpg", promptEn: "ball", promptMs: "bola", isCorrect: true },
          { imageUrl: "/gallery/car.jpg", promptEn: "car", promptMs: "kereta" },
        ],
      },
      {
        promptEn: "fish",
        promptMs: "ikan",
        imageUrl: "/gallery/fish.jpg",
        options: [
          { imageUrl: "/gallery/fish.jpg", promptEn: "fish", promptMs: "ikan", isCorrect: true },
          { imageUrl: "/gallery/flower.png", promptEn: "flower", promptMs: "bunga" },
          { imageUrl: "/gallery/cat.jpg", promptEn: "cat", promptMs: "kucing" },
        ],
      },
    ],
  },
  {
    titleEn: "Shapes Everywhere",
    titleMs: "Bentuk di Mana-mana",
    engineType: "PAIRING",
    groups: [
      {
        promptEn: "circle",
        promptMs: "bulatan",
        imageUrl: "/gallery/circle.png",
        options: [
          { imageUrl: "/gallery/square.png", promptEn: "square", promptMs: "segi empat" },
          { imageUrl: "/gallery/triangle.png", promptEn: "triangle", promptMs: "segi tiga" },
          { imageUrl: "/gallery/circle.png", promptEn: "circle", promptMs: "bulatan", isCorrect: true },
        ],
      },
      {
        promptEn: "square",
        promptMs: "segi empat",
        imageUrl: "/gallery/square.png",
        options: [
          { imageUrl: "/gallery/square.png", promptEn: "square", promptMs: "segi empat", isCorrect: true },
          { imageUrl: "/gallery/circle.png", promptEn: "circle", promptMs: "bulatan" },
          { imageUrl: "/gallery/triangle.png", promptEn: "triangle", promptMs: "segi tiga" },
        ],
      },
      {
        promptEn: "triangle",
        promptMs: "segi tiga",
        imageUrl: "/gallery/triangle.png",
        options: [
          { imageUrl: "/gallery/circle.png", promptEn: "circle", promptMs: "bulatan" },
          { imageUrl: "/gallery/triangle.png", promptEn: "triangle", promptMs: "segi tiga", isCorrect: true },
          { imageUrl: "/gallery/square.png", promptEn: "square", promptMs: "segi empat" },
        ],
      },
    ],
  },
  {
    titleEn: "Letter Friends",
    titleMs: "Kawan Huruf",
    engineType: "PAIRING",
    groups: [
      {
        promptEn: "A",
        promptMs: "A",
        imageUrl: "/gallery/letter-a.svg",
        options: [
          { imageUrl: "/gallery/letter-b.svg", promptEn: "B", promptMs: "B" },
          { imageUrl: "/gallery/letter-a.svg", promptEn: "A", promptMs: "A", isCorrect: true },
          { imageUrl: "/gallery/letter-c.svg", promptEn: "C", promptMs: "C" },
        ],
      },
      {
        promptEn: "B",
        promptMs: "B",
        imageUrl: "/gallery/letter-b.svg",
        options: [
          { imageUrl: "/gallery/letter-b.svg", promptEn: "B", promptMs: "B", isCorrect: true },
          { imageUrl: "/gallery/letter-c.svg", promptEn: "C", promptMs: "C" },
          { imageUrl: "/gallery/letter-a.svg", promptEn: "A", promptMs: "A" },
        ],
      },
      {
        promptEn: "C",
        promptMs: "C",
        imageUrl: "/gallery/letter-c.svg",
        options: [
          { imageUrl: "/gallery/letter-a.svg", promptEn: "A", promptMs: "A" },
          { imageUrl: "/gallery/letter-c.svg", promptEn: "C", promptMs: "C", isCorrect: true },
          { imageUrl: "/gallery/letter-b.svg", promptEn: "B", promptMs: "B" },
        ],
      },
    ],
  },
  {
    titleEn: "My Family",
    titleMs: "Keluarga Saya",
    engineType: "PAIRING",
    groups: [
      {
        promptEn: "mother",
        promptMs: "emak",
        imageUrl: "/gallery/mother.png",
        options: [
          { imageUrl: "/gallery/father.png", promptEn: "father", promptMs: "bapa" },
          { imageUrl: "/gallery/mother.png", promptEn: "mother", promptMs: "emak", isCorrect: true },
          { imageUrl: "/gallery/baby.png", promptEn: "baby", promptMs: "bayi" },
        ],
      },
      {
        promptEn: "father",
        promptMs: "bapa",
        imageUrl: "/gallery/father.png",
        options: [
          { imageUrl: "/gallery/father.png", promptEn: "father", promptMs: "bapa", isCorrect: true },
          { imageUrl: "/gallery/mother.png", promptEn: "mother", promptMs: "emak" },
          { imageUrl: "/gallery/baby.png", promptEn: "baby", promptMs: "bayi" },
        ],
      },
      {
        promptEn: "baby",
        promptMs: "bayi",
        imageUrl: "/gallery/baby.png",
        options: [
          { imageUrl: "/gallery/baby.png", promptEn: "baby", promptMs: "bayi", isCorrect: true },
          { imageUrl: "/gallery/mother.png", promptEn: "mother", promptMs: "emak" },
          { imageUrl: "/gallery/father.png", promptEn: "father", promptMs: "bapa" },
        ],
      },
    ],
  },
  {
    titleEn: "Everyday Things",
    titleMs: "Barang Harian",
    engineType: "PAIRING",
    groups: [
      {
        promptEn: "cup",
        promptMs: "cawan",
        imageUrl: "/gallery/cup.jpg",
        options: [
          { imageUrl: "/gallery/spoon.jpg", promptEn: "spoon", promptMs: "sudu" },
          { imageUrl: "/gallery/cup.jpg", promptEn: "cup", promptMs: "cawan", isCorrect: true },
          { imageUrl: "/gallery/bag.jpg", promptEn: "bag", promptMs: "beg" },
        ],
      },
      {
        promptEn: "spoon",
        promptMs: "sudu",
        imageUrl: "/gallery/spoon.jpg",
        options: [
          { imageUrl: "/gallery/spoon.jpg", promptEn: "spoon", promptMs: "sudu", isCorrect: true },
          { imageUrl: "/gallery/cup.jpg", promptEn: "cup", promptMs: "cawan" },
          { imageUrl: "/gallery/shoe.jpg", promptEn: "shoe", promptMs: "kasut" },
        ],
      },
      {
        promptEn: "shoe",
        promptMs: "kasut",
        imageUrl: "/gallery/shoe.jpg",
        options: [
          { imageUrl: "/gallery/bag.jpg", promptEn: "bag", promptMs: "beg" },
          { imageUrl: "/gallery/shoe.jpg", promptEn: "shoe", promptMs: "kasut", isCorrect: true },
          { imageUrl: "/gallery/cup.jpg", promptEn: "cup", promptMs: "cawan" },
        ],
      },
      {
        promptEn: "bag",
        promptMs: "beg",
        imageUrl: "/gallery/bag.jpg",
        options: [
          { imageUrl: "/gallery/bag.jpg", promptEn: "bag", promptMs: "beg", isCorrect: true },
          { imageUrl: "/gallery/shoe.jpg", promptEn: "shoe", promptMs: "kasut" },
          { imageUrl: "/gallery/spoon.jpg", promptEn: "spoon", promptMs: "sudu" },
        ],
      },
    ],
  },
  {
    titleEn: "Listen and Find",
    titleMs: "Dengar dan Cari",
    engineType: "LISTEN_PICK",
    groups: [
      {
        promptEn: "cat",
        promptMs: "kucing",
        options: [
          { imageUrl: "/gallery/dog.jpg", promptEn: "dog", promptMs: "anjing" },
          { imageUrl: "/gallery/cat.jpg", promptEn: "cat", promptMs: "kucing", isCorrect: true },
          { imageUrl: "/gallery/fish.jpg", promptEn: "fish", promptMs: "ikan" },
        ],
      },
      {
        promptEn: "apple",
        promptMs: "epal",
        options: [
          { imageUrl: "/gallery/apple.jpg", promptEn: "apple", promptMs: "epal", isCorrect: true },
          { imageUrl: "/gallery/ball.jpg", promptEn: "ball", promptMs: "bola" },
          { imageUrl: "/gallery/sun.png", promptEn: "sun", promptMs: "matahari" },
        ],
      },
      {
        promptEn: "fish",
        promptMs: "ikan",
        options: [
          { imageUrl: "/gallery/cat.jpg", promptEn: "cat", promptMs: "kucing" },
          { imageUrl: "/gallery/dog.jpg", promptEn: "dog", promptMs: "anjing" },
          { imageUrl: "/gallery/fish.jpg", promptEn: "fish", promptMs: "ikan", isCorrect: true },
        ],
      },
      {
        promptEn: "ball",
        promptMs: "bola",
        options: [
          { imageUrl: "/gallery/ball.jpg", promptEn: "ball", promptMs: "bola", isCorrect: true },
          { imageUrl: "/gallery/car.jpg", promptEn: "car", promptMs: "kereta" },
          { imageUrl: "/gallery/star.png", promptEn: "star", promptMs: "bintang" },
        ],
      },
    ],
  },
  {
    titleEn: "Word Garden",
    titleMs: "Taman Perkataan",
    engineType: "LISTEN_PICK",
    groups: [
      {
        promptEn: "flower",
        promptMs: "bunga",
        options: [
          { imageUrl: "/gallery/flower.png", promptEn: "flower", promptMs: "bunga", isCorrect: true },
          { imageUrl: "/gallery/sun.png", promptEn: "sun", promptMs: "matahari" },
          { imageUrl: "/gallery/star.png", promptEn: "star", promptMs: "bintang" },
        ],
      },
      {
        promptEn: "sun",
        promptMs: "matahari",
        options: [
          { imageUrl: "/gallery/star.png", promptEn: "star", promptMs: "bintang" },
          { imageUrl: "/gallery/sun.png", promptEn: "sun", promptMs: "matahari", isCorrect: true },
          { imageUrl: "/gallery/flower.png", promptEn: "flower", promptMs: "bunga" },
        ],
      },
      {
        promptEn: "car",
        promptMs: "kereta",
        options: [
          { imageUrl: "/gallery/ball.jpg", promptEn: "ball", promptMs: "bola" },
          { imageUrl: "/gallery/car.jpg", promptEn: "car", promptMs: "kereta", isCorrect: true },
          { imageUrl: "/gallery/apple.jpg", promptEn: "apple", promptMs: "epal" },
        ],
      },
      {
        promptEn: "star",
        promptMs: "bintang",
        options: [
          { imageUrl: "/gallery/star.png", promptEn: "star", promptMs: "bintang", isCorrect: true },
          { imageUrl: "/gallery/flower.png", promptEn: "flower", promptMs: "bunga" },
          { imageUrl: "/gallery/ball.jpg", promptEn: "ball", promptMs: "bola" },
        ],
      },
    ],
  },
  {
    titleEn: "Count with Me",
    titleMs: "Mari Mengira",
    engineType: "COUNTING",
    groups: [
      {
        promptEn: "How many apples?",
        promptMs: "Berapa banyak epal?",
        imageUrl: "/gallery/apple.jpg",
        count: 3,
        options: [
          { value: "2", isCorrect: false },
          { value: "3", isCorrect: true },
          { value: "5" },
        ],
      },
      {
        promptEn: "How many stars?",
        promptMs: "Berapa banyak bintang?",
        imageUrl: "/gallery/star.png",
        count: 5,
        options: [
          { value: "3" },
          { value: "4" },
          { value: "5", isCorrect: true },
        ],
      },
      {
        promptEn: "How many balls?",
        promptMs: "Berapa banyak bola?",
        imageUrl: "/gallery/ball.jpg",
        count: 2,
        options: [
          { value: "1" },
          { value: "2", isCorrect: true },
          { value: "4" },
        ],
      },
      {
        promptEn: "How many flowers?",
        promptMs: "Berapa banyak bunga?",
        imageUrl: "/gallery/flower.png",
        count: 4,
        options: [
          { value: "2" },
          { value: "4", isCorrect: true },
          { value: "6" },
        ],
      },
    ],
  },
  {
    // Engine ④ (P1): each question is one scene the child rebuilds from
    // pieces. The grid size comes from the assigned difficulty, so the pack
    // stores only the picture.
    titleEn: "Puzzle Time",
    titleMs: "Masa Puzzle",
    engineType: "PUZZLE",
    groups: [
      {
        promptEn: "Under the sea",
        promptMs: "Di bawah laut",
        imageUrl: "/gallery/puzzle-sea.jpg",
        options: [],
      },
      {
        promptEn: "In the jungle",
        promptMs: "Di dalam hutan",
        imageUrl: "/gallery/puzzle-jungle.jpg",
        options: [],
      },
      {
        promptEn: "Out in space",
        promptMs: "Di angkasa",
        imageUrl: "/gallery/puzzle-space.jpg",
        options: [],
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
      engineType: pack.engineType,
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
        imageUrl: group.imageUrl ?? null,
        // Counting prompts carry how many objects to draw (engine contract).
        answerValue: group.count !== undefined ? String(group.count) : null,
      },
    });
    for (const option of group.options) {
      await prisma.activityItem.create({
        data: {
          activityId: activity.id,
          kind: "OPTION",
          groupId,
          order: order++,
          promptEn: option.promptEn ?? null,
          promptMs: option.promptMs ?? null,
          imageUrl: option.imageUrl ?? null,
          answerValue: option.value ?? option.promptEn ?? null,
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

  // Admin assigns the demo teacher to both seeded classes (F11 role split).
  for (const klass of [sunflower, rainbow]) {
    if (klass.teacherId !== teacher1.id) {
      await prisma.class.update({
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
    const existing = await prisma.student.findFirst({
      where: { displayName: s.displayName, classId: cls.id },
    });
    if (!existing) {
      await prisma.student.create({
        data: { displayName: s.displayName, avatar: s.avatar, classId: cls.id },
      });
    }
  }

  // Preset content + assignments so the student flow is demoable before
  // teacher-side assignment (T8.1) exists. Covers all four engines
  // (pairing, listen-and-pick, counting, puzzle) with the preset pack set.
  const activities = [];
  for (const pack of CONTENT_PACKS) {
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
  console.log(`  activities: ${activities.length} (pairing, listen-pick, counting, puzzle packs)`);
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
