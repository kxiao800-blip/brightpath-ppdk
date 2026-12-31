/**
 * Preset activity content, kept in one data module so the seed and the
 * one-off content refresh script always agree.
 *
 * Question shapes exercised here (all rendered by the same generic player):
 *   PAIRING      — a BIG PICTURE and word answers underneath (picture → name)
 *   PAIRING      — a big picture and other pictures (picture → picture)
 *   LISTEN_PICK  — a spoken + written word and picture answers (word → picture)
 *   COUNTING     — objects to count and number answers
 *   PUZZLE       — one scene rebuilt from pieces
 *   COLOR_MATCH  — one colour swatch and colour answers
 *
 * The picture→name packs deliberately never repeat the prompt picture among
 * the answers: the child reads the word instead of matching two identical
 * images (user feedback 2026-10-25).
 */

import { EXTRA_PACKS } from "./learning-packs";
import type { EngineType, LearningCategory } from "../src/lib/entities";

export type SeedOption = {
  imageUrl?: string;
  promptEn?: string;
  promptMs?: string;
  /** Numeric answer for counting options; defaults to promptEn. */
  value?: string;
  isCorrect?: boolean;
};

export type SeedGroup = {
  promptEn: string;
  promptMs?: string;
  imageUrl?: string;
  /** COUNTING only: how many objects to draw. */
  count?: number;
  options: SeedOption[];
};

export type SeedPack = {
  titleEn: string;
  titleMs: string;
  engineType: EngineType;
  category: LearningCategory;
  groups: SeedGroup[];
};

/** A word answer (no picture) — used by the picture→name packs. */
const word = (promptEn: string, promptMs?: string): SeedOption => ({ promptEn, promptMs });
const wordCorrect = (promptEn: string, promptMs?: string): SeedOption => ({
  promptEn,
  promptMs,
  isCorrect: true,
});

/** A picture answer — used by the word→picture and listening packs. */
const pic = (imageUrl: string, promptEn: string, promptMs?: string): SeedOption => ({
  imageUrl,
  promptEn,
  promptMs,
});
const picCorrect = (imageUrl: string, promptEn: string, promptMs?: string): SeedOption => ({
  imageUrl,
  promptEn,
  promptMs,
  isCorrect: true,
});

export const CONTENT_PACKS: SeedPack[] = [
  {
    titleEn: "Picture and Word",
    titleMs: "Gambar dan Perkataan",
    engineType: "PAIRING",
    category: "LITERACY",
    groups: [
      {
        promptEn: "cat",
        promptMs: "kucing",
        imageUrl: "/gallery/cat.jpg",
        options: [word("dog", "anjing"), wordCorrect("cat", "kucing"), word("fish", "ikan")],
      },
      {
        promptEn: "apple",
        promptMs: "epal",
        imageUrl: "/gallery/apple.jpg",
        options: [wordCorrect("apple", "epal"), word("ball", "bola"), word("star", "bintang")],
      },
      {
        promptEn: "ball",
        promptMs: "bola",
        imageUrl: "/gallery/ball.jpg",
        options: [word("sun", "matahari"), wordCorrect("ball", "bola"), word("car", "kereta")],
      },
      {
        promptEn: "fish",
        promptMs: "ikan",
        imageUrl: "/gallery/fish.jpg",
        options: [wordCorrect("fish", "ikan"), word("flower", "bunga"), word("cat", "kucing")],
      },
      {
        promptEn: "bag",
        promptMs: "beg",
        imageUrl: "/gallery/bag.jpg",
        options: [word("cup", "cawan"), word("shoe", "kasut"), wordCorrect("bag", "beg")],
      },
    ],
  },
  {
    titleEn: "Name the Shape",
    titleMs: "Namakan Bentuk",
    engineType: "PAIRING",
    category: "COGNITIVE",
    groups: [
      {
        promptEn: "circle",
        promptMs: "bulatan",
        imageUrl: "/gallery/circle.png",
        options: [
          word("square", "segi empat"),
          word("triangle", "segi tiga"),
          wordCorrect("circle", "bulatan"),
        ],
      },
      {
        promptEn: "square",
        promptMs: "segi empat",
        imageUrl: "/gallery/square.png",
        options: [wordCorrect("square", "segi empat"), word("circle", "bulatan"), word("star", "bintang")],
      },
      {
        promptEn: "triangle",
        promptMs: "segi tiga",
        imageUrl: "/gallery/triangle.png",
        options: [
          word("circle", "bulatan"),
          wordCorrect("triangle", "segi tiga"),
          word("square", "segi empat"),
        ],
      },
      {
        promptEn: "star",
        promptMs: "bintang",
        imageUrl: "/gallery/star.png",
        options: [wordCorrect("star", "bintang"), word("heart", "hati"), word("circle", "bulatan")],
      },
      {
        promptEn: "heart",
        promptMs: "hati",
        imageUrl: "/gallery/heart.png",
        options: [word("star", "bintang"), wordCorrect("heart", "hati"), word("kite", "layang-layang")],
      },
      {
        promptEn: "crescent",
        promptMs: "bulan sabit",
        imageUrl: "/gallery/crescent.png",
        options: [word("star", "bintang"), wordCorrect("crescent", "bulan sabit"), word("sun", "matahari")],
      },
    ],
  },
  {
    titleEn: "Letter Sounds",
    titleMs: "Bunyi Huruf",
    engineType: "PAIRING",
    category: "LITERACY",
    groups: [
      {
        promptEn: "A",
        promptMs: "A",
        imageUrl: "/gallery/letter-a.svg",
        options: [word("B"), wordCorrect("A"), word("C")],
      },
      {
        promptEn: "B",
        promptMs: "B",
        imageUrl: "/gallery/letter-b.svg",
        options: [wordCorrect("B"), word("C"), word("D")],
      },
      {
        promptEn: "C",
        promptMs: "C",
        imageUrl: "/gallery/letter-c.svg",
        options: [word("A"), wordCorrect("C"), word("D")],
      },
      {
        promptEn: "D",
        promptMs: "D",
        imageUrl: "/gallery/letter-d.svg",
        options: [wordCorrect("D"), word("E"), word("F")],
      },
      {
        promptEn: "E",
        promptMs: "E",
        imageUrl: "/gallery/letter-e.svg",
        options: [word("D"), wordCorrect("E"), word("F")],
      },
      {
        promptEn: "F",
        promptMs: "F",
        imageUrl: "/gallery/letter-f.svg",
        options: [word("E"), wordCorrect("F"), word("A")],
      },
    ],
  },
  {
    titleEn: "My Family Words",
    titleMs: "Perkataan Keluarga",
    engineType: "PAIRING",
    category: "LIVING_SKILLS",
    groups: [
      {
        promptEn: "mother",
        promptMs: "emak",
        imageUrl: "/gallery/mother.png",
        options: [word("father", "bapa"), wordCorrect("mother", "emak"), word("baby", "bayi")],
      },
      {
        promptEn: "father",
        promptMs: "bapa",
        imageUrl: "/gallery/father.png",
        options: [wordCorrect("father", "bapa"), word("mother", "emak"), word("baby", "bayi")],
      },
      {
        promptEn: "baby",
        promptMs: "bayi",
        imageUrl: "/gallery/baby.png",
        options: [wordCorrect("baby", "bayi"), word("boy", "budak lelaki"), word("girl", "budak perempuan")],
      },
      {
        promptEn: "boy",
        promptMs: "budak lelaki",
        imageUrl: "/gallery/boy.png",
        options: [wordCorrect("boy", "budak lelaki"), word("girl", "budak perempuan"), word("baby", "bayi")],
      },
      {
        promptEn: "girl",
        promptMs: "budak perempuan",
        imageUrl: "/gallery/girl.png",
        options: [word("boy", "budak lelaki"), wordCorrect("girl", "budak perempuan"), word("mother", "emak")],
      },
    ],
  },
  {
    titleEn: "Everyday Things Words",
    titleMs: "Perkataan Barang Harian",
    engineType: "PAIRING",
    category: "LIVING_SKILLS",
    groups: [
      {
        promptEn: "cup",
        promptMs: "cawan",
        imageUrl: "/gallery/cup.jpg",
        options: [word("spoon", "sudu"), wordCorrect("cup", "cawan"), word("bag", "beg")],
      },
      {
        promptEn: "spoon",
        promptMs: "sudu",
        imageUrl: "/gallery/spoon.jpg",
        options: [wordCorrect("spoon", "sudu"), word("cup", "cawan"), word("shoe", "kasut")],
      },
      {
        promptEn: "shoe",
        promptMs: "kasut",
        imageUrl: "/gallery/shoe.jpg",
        options: [word("bag", "beg"), wordCorrect("shoe", "kasut"), word("cup", "cawan")],
      },
      {
        promptEn: "book",
        promptMs: "buku",
        imageUrl: "/gallery/book.jpg",
        options: [wordCorrect("book", "buku"), word("pencil", "pensel"), word("chair", "kerusi")],
      },
      {
        promptEn: "chair",
        promptMs: "kerusi",
        imageUrl: "/gallery/chair.jpg",
        options: [word("table", "meja"), wordCorrect("chair", "kerusi"), word("book", "buku")],
      },
    ],
  },
  {
    titleEn: "Body and Face",
    titleMs: "Anggota Badan",
    engineType: "PAIRING",
    category: "LIVING_SKILLS",
    groups: [
      {
        promptEn: "hand",
        promptMs: "tangan",
        imageUrl: "/gallery/hand.png",
        options: [wordCorrect("hand", "tangan"), word("eye", "mata"), word("nose", "hidung")],
      },
      {
        promptEn: "eye",
        promptMs: "mata",
        imageUrl: "/gallery/eye.png",
        options: [wordCorrect("eye", "mata"), word("ear", "telinga"), word("hand", "tangan")],
      },
      {
        promptEn: "ear",
        promptMs: "telinga",
        imageUrl: "/gallery/ear.png",
        options: [word("nose", "hidung"), wordCorrect("ear", "telinga"), word("eye", "mata")],
      },
      {
        promptEn: "nose",
        promptMs: "hidung",
        imageUrl: "/gallery/nose.png",
        options: [wordCorrect("nose", "hidung"), word("hand", "tangan"), word("eye", "mata")],
      },
    ],
  },
  {
    titleEn: "Listen and Find",
    titleMs: "Dengar dan Cari",
    engineType: "LISTEN_PICK",
    category: "COMMUNICATION",
    groups: [
      {
        promptEn: "cat",
        promptMs: "kucing",
        options: [pic("/gallery/dog.jpg", "dog", "anjing"), picCorrect("/gallery/cat.jpg", "cat", "kucing"), pic("/gallery/fish.jpg", "fish", "ikan")],
      },
      {
        promptEn: "apple",
        promptMs: "epal",
        options: [picCorrect("/gallery/apple.jpg", "apple", "epal"), pic("/gallery/ball.jpg", "ball", "bola"), pic("/gallery/sun.png", "sun", "matahari")],
      },
      {
        promptEn: "fish",
        promptMs: "ikan",
        options: [pic("/gallery/cat.jpg", "cat", "kucing"), pic("/gallery/dog.jpg", "dog", "anjing"), picCorrect("/gallery/fish.jpg", "fish", "ikan")],
      },
      {
        promptEn: "ball",
        promptMs: "bola",
        options: [picCorrect("/gallery/ball.jpg", "ball", "bola"), pic("/gallery/car.jpg", "car", "kereta"), pic("/gallery/star.png", "star", "bintang")],
      },
      {
        promptEn: "rabbit",
        promptMs: "arnab",
        options: [picCorrect("/gallery/rabbit.jpg", "rabbit", "arnab"), pic("/gallery/lion.jpg", "lion", "singa"), pic("/gallery/frog.jpg", "frog", "katak")],
      },
      {
        promptEn: "lion",
        promptMs: "singa",
        options: [pic("/gallery/bird.jpg", "bird", "burung"), picCorrect("/gallery/lion.jpg", "lion", "singa"), pic("/gallery/frog.jpg", "frog", "katak")],
      },
      {
        promptEn: "frog",
        promptMs: "katak",
        options: [picCorrect("/gallery/frog.jpg", "frog", "katak"), pic("/gallery/bird.jpg", "bird", "burung"), pic("/gallery/butterfly.jpg", "butterfly", "kupu-kupu")],
      },
    ],
  },
  {
    titleEn: "Word Garden",
    titleMs: "Taman Perkataan",
    engineType: "LISTEN_PICK",
    category: "COMMUNICATION",
    groups: [
      {
        promptEn: "flower",
        promptMs: "bunga",
        options: [picCorrect("/gallery/flower.png", "flower", "bunga"), pic("/gallery/sun.png", "sun", "matahari"), pic("/gallery/star.png", "star", "bintang")],
      },
      {
        promptEn: "sun",
        promptMs: "matahari",
        options: [pic("/gallery/star.png", "star", "bintang"), picCorrect("/gallery/sun.png", "sun", "matahari"), pic("/gallery/flower.png", "flower", "bunga")],
      },
      {
        promptEn: "car",
        promptMs: "kereta",
        options: [pic("/gallery/ball.jpg", "ball", "bola"), picCorrect("/gallery/car.jpg", "car", "kereta"), pic("/gallery/apple.jpg", "apple", "epal")],
      },
      {
        promptEn: "star",
        promptMs: "bintang",
        options: [picCorrect("/gallery/star.png", "star", "bintang"), pic("/gallery/flower.png", "flower", "bunga"), pic("/gallery/ball.jpg", "ball", "bola")],
      },
      {
        promptEn: "tree",
        promptMs: "pokok",
        options: [picCorrect("/gallery/tree.png", "tree", "pokok"), pic("/gallery/cloud.png", "cloud", "awan"), pic("/gallery/sun.png", "sun", "matahari")],
      },
      {
        promptEn: "rain",
        promptMs: "hujan",
        options: [pic("/gallery/sun.png", "sun", "matahari"), picCorrect("/gallery/rain.png", "rain", "hujan"), pic("/gallery/tree.png", "tree", "pokok")],
      },
    ],
  },
  {
    titleEn: "Animal Friends",
    titleMs: "Kawan Haiwan",
    engineType: "LISTEN_PICK",
    category: "COMMUNICATION",
    groups: [
      {
        promptEn: "bird",
        promptMs: "burung",
        options: [picCorrect("/gallery/bird.jpg", "bird", "burung"), pic("/gallery/butterfly.jpg", "butterfly", "kupu-kupu"), pic("/gallery/frog.jpg", "frog", "katak")],
      },
      {
        promptEn: "Which animal has long ears and hops?",
        promptMs: "Haiwan manakah yang bertelinga panjang dan melompat?",
        options: [picCorrect("/gallery/rabbit.jpg", "rabbit", "arnab"), pic("/gallery/lion.jpg", "lion", "singa"), pic("/gallery/frog.jpg", "frog", "katak")],
      },
      {
        promptEn: "elephant",
        promptMs: "gajah",
        options: [picCorrect("/gallery/elephant.jpg", "elephant", "gajah"), pic("/gallery/lion.jpg", "lion", "singa"), pic("/gallery/dog.jpg", "dog", "anjing")],
      },
      {
        promptEn: "butterfly",
        promptMs: "kupu-kupu",
        options: [picCorrect("/gallery/butterfly.jpg", "butterfly", "kupu-kupu"), pic("/gallery/bird.jpg", "bird", "burung"), pic("/gallery/rabbit.jpg", "rabbit", "arnab")],
      },
      {
        promptEn: "dog",
        promptMs: "anjing",
        options: [picCorrect("/gallery/dog.jpg", "dog", "anjing"), pic("/gallery/cat.jpg", "cat", "kucing"), pic("/gallery/fish.jpg", "fish", "ikan")],
      },
      {
        promptEn: "Which animal is a big cat?",
        promptMs: "Haiwan manakah daripada keluarga kucing besar?",
        options: [picCorrect("/gallery/lion.jpg", "lion", "singa"), pic("/gallery/elephant.jpg", "elephant", "gajah"), pic("/gallery/bird.jpg", "bird", "burung")],
      },
    ],
  },
  {
    titleEn: "Word to Picture",
    titleMs: "Perkataan kepada Gambar",
    engineType: "LISTEN_PICK",
    category: "COMMUNICATION",
    groups: [
      {
        promptEn: "cup",
        promptMs: "cawan",
        options: [pic("/gallery/spoon.jpg", "spoon", "sudu"), picCorrect("/gallery/cup.jpg", "cup", "cawan"), pic("/gallery/bag.jpg", "bag", "beg")],
      },
      {
        promptEn: "spoon",
        promptMs: "sudu",
        options: [picCorrect("/gallery/spoon.jpg", "spoon", "sudu"), pic("/gallery/cup.jpg", "cup", "cawan"), pic("/gallery/shoe.jpg", "shoe", "kasut")],
      },
      {
        promptEn: "book",
        promptMs: "buku",
        options: [pic("/gallery/pencil.jpg", "pencil", "pensel"), picCorrect("/gallery/book.jpg", "book", "buku"), pic("/gallery/chair.jpg", "chair", "kerusi")],
      },
      {
        promptEn: "mother",
        promptMs: "emak",
        options: [pic("/gallery/father.png", "father", "bapa"), picCorrect("/gallery/mother.png", "mother", "emak"), pic("/gallery/baby.png", "baby", "bayi")],
      },
      {
        promptEn: "father",
        promptMs: "bapa",
        options: [picCorrect("/gallery/father.png", "father", "bapa"), pic("/gallery/mother.png", "mother", "emak"), pic("/gallery/baby.png", "baby", "bayi")],
      },
      {
        promptEn: "girl",
        promptMs: "budak perempuan",
        options: [pic("/gallery/boy.png", "boy", "budak lelaki"), picCorrect("/gallery/girl.png", "girl", "budak perempuan"), pic("/gallery/baby.png", "baby", "bayi")],
      },
    ],
  },
  {
    titleEn: "Count with Me",
    titleMs: "Mari Mengira",
    engineType: "COUNTING",
    category: "NUMERACY",
    groups: [
      {
        promptEn: "How many apples?",
        promptMs: "Berapa banyak epal?",
        imageUrl: "/gallery/apple.jpg",
        count: 3,
        options: [{ value: "2" }, { value: "3", isCorrect: true }, { value: "5" }],
      },
      {
        promptEn: "How many stars?",
        promptMs: "Berapa banyak bintang?",
        imageUrl: "/gallery/star.png",
        count: 5,
        options: [{ value: "3" }, { value: "4" }, { value: "5", isCorrect: true }],
      },
      {
        promptEn: "How many balls?",
        promptMs: "Berapa banyak bola?",
        imageUrl: "/gallery/ball.jpg",
        count: 2,
        options: [{ value: "1" }, { value: "2", isCorrect: true }, { value: "4" }],
      },
      {
        promptEn: "How many flowers?",
        promptMs: "Berapa banyak bunga?",
        imageUrl: "/gallery/flower.png",
        count: 4,
        options: [{ value: "2" }, { value: "4", isCorrect: true }, { value: "6" }],
      },
      {
        promptEn: "How many fish?",
        promptMs: "Berapa banyak ikan?",
        imageUrl: "/gallery/fish.jpg",
        count: 6,
        options: [{ value: "4" }, { value: "6", isCorrect: true }, { value: "8" }],
      },
      {
        promptEn: "How many cars?",
        promptMs: "Berapa banyak kereta?",
        imageUrl: "/gallery/car.jpg",
        count: 7,
        options: [{ value: "5" }, { value: "7", isCorrect: true }, { value: "9" }],
      },
    ],
  },
  {
    titleEn: "Puzzle Time",
    titleMs: "Masa Puzzle",
    engineType: "PUZZLE",
    category: "COGNITIVE",
    groups: [
      { promptEn: "Under the sea", promptMs: "Di bawah laut", imageUrl: "/gallery/puzzle-sea.jpg", options: [] },
      { promptEn: "In the jungle", promptMs: "Di dalam hutan", imageUrl: "/gallery/puzzle-jungle.jpg", options: [] },
      { promptEn: "Out in space", promptMs: "Di angkasa", imageUrl: "/gallery/puzzle-space.jpg", options: [] },
    ],
  },
  {
    titleEn: "Color Match",
    titleMs: "Padan Warna",
    engineType: "COLOR_MATCH",
    category: "COGNITIVE",
    groups: [
      {
        promptEn: "Find red",
        promptMs: "Cari merah",
        options: [{ value: "red", promptEn: "red", promptMs: "merah", isCorrect: true }, { value: "blue", promptEn: "blue", promptMs: "biru" }, { value: "yellow", promptEn: "yellow", promptMs: "kuning" }],
      },
      {
        promptEn: "Find blue",
        promptMs: "Cari biru",
        options: [{ value: "blue", promptEn: "blue", promptMs: "biru", isCorrect: true }, { value: "red", promptEn: "red", promptMs: "merah" }, { value: "green", promptEn: "green", promptMs: "hijau" }],
      },
      {
        promptEn: "Find yellow",
        promptMs: "Cari kuning",
        options: [{ value: "yellow", promptEn: "yellow", promptMs: "kuning", isCorrect: true }, { value: "purple", promptEn: "purple", promptMs: "ungu" }, { value: "blue", promptEn: "blue", promptMs: "biru" }],
      },
      {
        promptEn: "Find green",
        promptMs: "Cari hijau",
        options: [{ value: "green", promptEn: "green", promptMs: "hijau", isCorrect: true }, { value: "pink", promptEn: "pink", promptMs: "merah jambu" }, { value: "orange", promptEn: "orange", promptMs: "oren" }],
      },
      {
        promptEn: "Find orange",
        promptMs: "Cari oren",
        options: [{ value: "orange", promptEn: "orange", promptMs: "oren", isCorrect: true }, { value: "blue", promptEn: "blue", promptMs: "biru" }, { value: "brown", promptEn: "brown", promptMs: "coklat" }],
      },
      {
        promptEn: "Find purple",
        promptMs: "Cari ungu",
        options: [{ value: "purple", promptEn: "purple", promptMs: "ungu", isCorrect: true }, { value: "yellow", promptEn: "yellow", promptMs: "kuning" }, { value: "green", promptEn: "green", promptMs: "hijau" }],
      },
    ],
  },
  ...EXTRA_PACKS,
];
