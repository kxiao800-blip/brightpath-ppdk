import type { SeedGroup, SeedPack } from "./preset-packs";
import { GALLERY_IMAGES } from "../src/lib/gallery";

// Authoring order is answer, then two distractors. The player rotates after
// applying the teacher's difficulty, so the first option isn't a position cue.
type Card = [picture: string, question: string, answer: string, other: string, another: string];
type Listening = [request: string, target: string, other: string, another: string];

function picture(id: string) {
  const entry = GALLERY_IMAGES.find((item) => item.id === id);
  if (!entry) throw new Error("Unknown gallery picture: " + id);
  return entry.url;
}

function cards(category: SeedPack["category"], titleEn: string, titleMs: string, rows: Card[]): SeedPack {
  return {
    category, titleEn, titleMs, engineType: "PAIRING",
    groups: rows.map(([id, promptEn, ...choices]) => ({
      imageUrl: picture(id), promptEn,
      options: choices.map((word, i) => ({ promptEn: word, isCorrect: i === 0 })),
    })),
  };
}

function listen(category: SeedPack["category"], titleEn: string, titleMs: string, rows: Listening[]): SeedPack {
  return {
    category, titleEn, titleMs, engineType: "LISTEN_PICK",
    groups: rows.map(([promptEn, ...choices]) => ({
      promptEn,
      options: choices.map((id, i) => ({ imageUrl: picture(id), promptEn: id, isCorrect: i === 0 })),
    })),
  };
}

function letters(series: string): SeedPack {
  const range = series[0] + " to " + series.at(-1);
  return cards("LITERACY", "Small Letters: " + range, "Huruf kecil " + range.replace(" to ", " hingga "),
    [...series.toLowerCase()].map((letter, i, all) => [
      "letter-" + letter, "Which small letter matches " + letter.toUpperCase() + "?",
      letter, all[(i + 2) % all.length], all[(i + 4) % all.length],
    ]));
}

function count(titleEn: string, titleMs: string, numbers: number[]): SeedPack {
  const objects = ["egg", "hat", "cat", "banana", "book", "cup", "bird", "flower"];
  return {
    titleEn, titleMs, category: "NUMERACY", engineType: "COUNTING",
    groups: numbers.map((n, index): SeedGroup => {
      const start = Math.max(1, Math.min(n - 1, 8));
      const item = objects[index];
      return {
        imageUrl: picture(item), promptEn: "How many " + item + "s?", count: n,
        options: [n, ...[start, start + 1, start + 2].filter(x => x !== n)]
          .map(x => ({ value: String(x), isCorrect: x === n })),
      };
    }),
  };
}

function sums(add: boolean): SeedPack {
  const examples = add ? [[1,1],[1,2],[2,2],[3,2],[4,2],[4,3],[5,3],[5,5]]
    : [[2,1],[3,1],[4,2],[5,2],[6,2],[7,3],[8,2],[10,3]];
  return cards("NUMERACY", add ? "Put Together" : "Take Away", add ? "Tambah" : "Tolak",
    examples.map(([a,b]) => {
      const result = add ? a + b : a - b;
      return [
        (add ? "plus-" : "minus-") + a + "-" + b,
        "What is " + a + (add ? " plus " : " minus ") + b + "?",
        String(result), String(result - 1), String(result === 10 ? 8 : result + 1),
      ];
    }));
}

export const EXTRA_PACKS: SeedPack[] = [
  letters("ABCDEFG"), letters("HIJKLMN"), letters("OPQRST"), letters("UVWXYZ"),
  cards("LITERACY", "First Letters", "Huruf pertama", [
    ["dog", "Which letter starts dog?", "D", "B", "T"],
    ["fish", "Which letter starts fish?", "F", "S", "H"],
    ["milk", "Which letter starts milk?", "M", "L", "N"],
    ["pencil", "Which letter starts pencil?", "P", "B", "C"],
    ["rabbit", "Which letter starts rabbit?", "R", "W", "A"],
    ["sun", "Which letter starts sun?", "S", "N", "T"],
    ["table", "Which letter starts table?", "T", "B", "D"],
  ]),
  cards("LITERACY", "Fill the Gap", "Lengkapkan perkataan", [
    ["cat", "c _ t. Which letter is missing?", "a", "o", "i"],
    ["dog", "d _ g. Which letter is missing?", "o", "e", "a"],
    ["sun", "s _ n. Which letter is missing?", "u", "i", "a"],
    ["bag", "b _ g. Which letter is missing?", "a", "u", "e"],
    ["hat", "h _ t. Which letter is missing?", "a", "i", "o"],
    ["cup", "c _ p. Which letter is missing?", "u", "a", "i"],
  ]),
  cards("LITERACY", "One and Many", "Satu dan banyak", [
    ["book", "One book. Two ...?", "books", "book", "booking"],
    ["egg", "One egg. Three ...?", "eggs", "egg", "eggz"],
    ["shoe", "One shoe. Two ...?", "shoes", "shoe", "show"],
    ["bird", "One bird. Four ...?", "birds", "bird", "birding"],
    ["tree", "One tree. Five ...?", "trees", "tree", "three"],
    ["baby", "One baby. Two ...?", "babies", "baby", "babys"],
  ]),
  count("Count 1 to 5", "Kira 1 hingga 5", [1,2,3,4,5,2,4,1]),
  count("Count 6 to 10", "Kira 6 hingga 10", [6,7,8,9,10,7,9,6]),
  sums(true), sums(false),
  cards("NUMERACY", "Number Steps", "Turutan nombor", [
    ["shoe", "1, 2, 3. What comes next?", "4", "5", "2"],
    ["shoe", "3, 4, 5. What comes next?", "6", "4", "7"],
    ["shoe", "6, 7, 8. What comes next?", "9", "10", "7"],
    ["shoe", "2, __, 4. Which number is missing?", "3", "1", "5"],
    ["shoe", "5, __, 7. Which number is missing?", "6", "8", "4"],
    ["shoe", "8, __, 10. Which number is missing?", "9", "7", "6"],
  ]),
  cards("NUMERACY", "More or Less", "Lebih atau kurang", [
    ["apple","Which is more than 2 apples?","3","1","2"],
    ["ball","Which is less than 3 balls?","2","4","3"],
    ["cup","Which is more than 4 cups?","6","4","3"],
    ["flower","Which is less than 5 flowers?","3","6","5"],
    ["star","Which is more than 7 stars?","9","7","6"],
    ["car","Which is less than 8 cars?","6","9","8"],
  ]),
  cards("COGNITIVE", "Shape Patterns", "Corak bentuk", [
    ["pattern-1","Circle, star, circle, star. What comes next?","circle","star","square"],
    ["pattern-2","Square, circle, square, circle. What comes next?","square","circle","triangle"],
    ["pattern-3","Star, star, circle, star, star. What comes next?","circle","star","square"],
    ["pattern-4","Triangle, circle, circle, triangle, circle. What comes next?","circle","triangle","star"],
    ["pattern-5","Circle, square, star, circle, square. What comes next?","star","circle","square"],
    ["pattern-6","Star, triangle, square, star, triangle. What comes next?","square","triangle","star"],
  ]),
  listen("COGNITIVE", "Find the Group", "Cari kumpulan", [
    ["Find a fruit.", "banana", "shoe", "rabbit"],
    ["Find something you can wear.", "shirt", "tree", "cup"],
    ["Which one is an animal?", "frog", "egg", "pencil"],
    ["Find a piece of furniture.", "chair", "hat", "apple"],
    ["Which one is a drink?", "milk", "rice", "spoon"],
    ["Which one can fly by itself?", "bird", "cat", "car"],
  ]),
  listen("COGNITIVE", "What Goes Together?", "Cari pasangan", [
    ["What goes on your feet before shoes?", "socks", "hat", "shirt"],
    ["Which one goes with a bowl of soup?", "spoon", "pencil", "ball"],
    ["Which animal lives in water and has fins?", "fish", "lion", "dog"],
    ["What can hold your books on the way to school?", "bag", "cup", "shoe"],
    ["What can you sit on at a table?", "chair", "milk", "hat"],
    ["Which one grows on a tree?", "apple", "car", "book"],
  ]),
  listen("COMMUNICATION", "Listen to My Request", "Dengar permintaan saya", [
    ["Please pass me the pencil.", "pencil", "book", "ball"],
    ["May I have some milk?", "milk", "bread", "egg"],
    ["Please bring me my bag.", "bag", "shirt", "hat"],
    ["Can I have the ball, please?", "ball", "apple", "orange"],
    ["Show me the window.", "window", "door", "table"],
    ["Please point to your nose.", "nose", "ear", "eye"],
  ]),
  cards("COMMUNICATION", "I Can Ask", "Saya boleh meminta", [
    ["cup","You are thirsty. What can you ask for?","Water, please","A pencil","A book"],
    ["bread","You are hungry. What can you ask for?","A snack","A ball","A hat"],
    ["door","The door is stuck. What can you say?","Please help","Good night","I am full"],
    ["ear","You did not hear. What can you say?","Say it again","I am full","Goodbye"],
    ["book","You want a story. What can you say?","Read to me","Pass the ball","Open the door"],
    ["chair","You need a rest. What can you say?","Break, please","I want milk","Play ball"],
  ]),
  cards("COMMUNICATION", "Talking About Feelings", "Bercakap tentang perasaan", [
    ["happy","I feel happy. Which word matches?","glad","sad","angry"],
    ["sad","I feel sad. How can I ask for comfort?","Stay with me","Pass the cup","I am full"],
    ["ear","It is too loud. What can I ask for?","Less noise","More music","A story"],
    ["sun","I feel hot. How can I tell someone?","I am hot","I am cold","I am full"],
    ["chair","I feel tired. What do I need?","A rest","More noise","A race"],
    ["hand","I want to stop. What can I say?","Please stop","Go faster","More, please"],
  ]),
  cards("COMMUNICATION", "Friendly Words", "Kata-kata mesra", [
    ["sun","It is morning. How do you greet a friend?","Good morning","Good night","Goodbye"],
    ["pencil","A friend lends you a pencil. What can you say?","Thank you","I am full","Good night"],
    ["ball","You want to join a game. What can you ask?","Can I play?","Is it cold?","What time?"],
    ["bag","You bump into a friend. What can you say?","Sorry","Good morning","I am hungry"],
    ["door","You are leaving. What can you say?","Goodbye","Welcome","Come in"],
    ["book","You want to borrow a book. What can you ask?","May I read it?","Is it raining?","Can I eat?"],
  ]),
  listen("LIVING_SKILLS", "Getting Dressed", "Memakai pakaian", [
    ["What do you wear on your head?", "hat", "socks", "shirt"],
    ["What do you wear on your upper body?", "shirt", "shoe", "hat"],
    ["What goes inside your shoes?", "socks", "pencil", "spoon"],
    ["Which one has a sole for walking?", "shoe", "shirt", "hat"],
    ["What keeps the sun off your face?", "hat", "socks", "shoe"],
    ["What can you carry your spare clothes in?", "bag", "ball", "cup"],
  ]),
  listen("LIVING_SKILLS", "Ready for School", "Bersedia untuk sekolah", [
    ["Pack something to write with.", "pencil", "apple", "spoon"],
    ["Pack something to read.", "book", "ball", "shirt"],
    ["Find your school bag.", "bag", "chair", "door"],
    ["Choose a fruit for snack time.", "orange", "milk", "bread"],
    ["Find a seat in the classroom.", "chair", "window", "pencil"],
    ["What do you open to enter the classroom?", "door", "table", "spoon"],
  ]),
  cards("LIVING_SKILLS", "Clean Hands", "Tangan bersih", [
    ["hand","Before eating, what do we wash?","Hands","Shoes","Books"],
    ["hand","What do we use to wet our hands?","Water","Milk","Rice"],
    ["hand","What helps clean wet hands?","Soap","Juice","Paint"],
    ["hand","With soap on our hands, what next?","Rub hands","Put on socks","Open a book"],
    ["hand","How do we remove the soap?","Rinse","Clap","Wave"],
    ["hand","What can dry clean hands?","A towel","A spoon","A pencil"],
  ]),
  cards("LIVING_SKILLS", "My Turn, Your Turn", "Giliran saya, giliran kamu", [
    ["ball","It is Mia's turn to throw. What can you do?","Wait","Grab the ball","Hide the ball"],
    ["pencil","You want a friend's pencil. What comes first?","Ask first","Take it","Hide it"],
    ["book","You finish a borrowed book. What next?","Return it","Hide it","Keep it"],
    ["hand","A friend says stop. What do you do?","Stop","Go faster","Keep going"],
    ["chair","Someone is ahead of you in line. What do you do?","Wait","Push past","Cut in"],
    ["sad","A friend says they feel sad. What can you ask?","Need help?","What colour?","What size?"],
  ]),
  cards("LIVING_SKILLS", "At the Table", "Di meja makan", [
    ["cup","What can we pour into a cup?","Water","A chair","A shoe"],
    ["spoon","Which tool helps us eat soup?","Spoon","Pencil","Book"],
    ["banana","What do we remove before eating a banana?","Peel","Shoes","Hat"],
    ["milk","You spill milk. What can you use?","A cloth","A ball","A fork"],
    ["rice","You want more rice. What can you say?","More, please","Goodbye","I am full"],
    ["hand","You finish eating. How do you clean your hands?","Wash them","Wave","Clap"],
  ]),
];
