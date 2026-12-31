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
      options: choices.map((id, i) => ({ imageUrl: picture(id), promptEn: id.replace(/^tw-/, "").replaceAll("-", " "), isCorrect: i === 0 })),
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

function count(titleEn: string, titleMs: string, numbers: number[],
  objects = ["egg", "hat", "cat", "banana", "book", "cup", "bird", "flower"], unit?: string): SeedPack {
  return {
    titleEn, titleMs, category: "NUMERACY", engineType: "COUNTING",
    groups: numbers.map((n, index): SeedGroup => {
      const start = Math.max(1, Math.min(n - 1, 8));
      const item = objects[index];
      return {
        imageUrl: picture(item), promptEn: "How many " + (unit ?? item + "s") + "?", count: n,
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
  cards("LITERACY", "Fruit Names", "Nama buah", [
    ["tw-watermelon", "Which word names this fruit?", "watermelon", "pineapple", "strawberry"],
    ["tw-pineapple", "Which word names this fruit?", "pineapple", "grapes", "lemon"],
    ["tw-grapes", "Which word names this fruit?", "grapes", "strawberry", "pear"],
    ["tw-strawberry", "Which word names this fruit?", "strawberry", "lemon", "watermelon"],
    ["tw-lemon", "Which word names this fruit?", "lemon", "pear", "pineapple"],
    ["tw-pear", "Which word names this fruit?", "pear", "watermelon", "grapes"],
  ]),
  cards("LITERACY", "On the Move", "Kenderaan", [
    ["tw-bicycle", "Which vehicle is this?", "bicycle", "taxi", "bus"],
    ["tw-taxi", "Which vehicle is this?", "taxi", "train", "helicopter"],
    ["tw-train", "Which vehicle is this?", "train", "bus", "boat"],
    ["tw-bus", "Which vehicle is this?", "bus", "helicopter", "bicycle"],
    ["tw-helicopter", "Which vehicle is this?", "helicopter", "boat", "taxi"],
    ["tw-sailboat", "Which vehicle is this?", "boat", "bicycle", "train"],
  ]),
  cards("LITERACY", "Sea Words", "Hidupan laut", [
    ["tw-dolphin", "What is this sea animal called?", "dolphin", "crab", "shark"],
    ["tw-crab", "What is this sea animal called?", "crab", "whale", "squid"],
    ["tw-whale", "What is this sea animal called?", "whale", "shark", "seal"],
    ["tw-shark", "What is this sea animal called?", "shark", "squid", "dolphin"],
    ["tw-squid", "What is this sea animal called?", "squid", "seal", "crab"],
    ["tw-seal", "What is this sea animal called?", "seal", "dolphin", "whale"],
  ]),
  cards("LITERACY", "Music Words", "Alat muzik", [
    ["tw-guitar", "Which instrument is shown?", "guitar", "trumpet", "saxophone"],
    ["tw-trumpet", "Which instrument is shown?", "trumpet", "drum", "violin"],
    ["tw-drum", "Which instrument is shown?", "drum", "saxophone", "flute"],
    ["tw-saxophone", "Which instrument is shown?", "saxophone", "violin", "guitar"],
    ["tw-violin", "Which instrument is shown?", "violin", "flute", "trumpet"],
    ["tw-flute", "Which instrument is shown?", "flute", "guitar", "drum"],
  ]),
  cards("LITERACY", "Weather Words", "Kata cuaca", [
    ["tw-rainbow", "Which weather word matches the picture?", "rainbow", "snowflake", "cloud"],
    ["tw-snowflake", "Which weather word matches the picture?", "snowflake", "tornado", "lightning"],
    ["tw-tornado", "Which weather word matches the picture?", "tornado", "cloud", "rain"],
    ["tw-cloud", "Which weather word matches the picture?", "cloud", "lightning", "rainbow"],
    ["tw-lightning", "Which weather word matches the picture?", "lightning", "rain", "snowflake"],
    ["tw-cloud-with-rain", "Which weather word matches the picture?", "rain", "rainbow", "tornado"],
  ]),
  cards("LITERACY", "Rhyme Time", "Rima", [
    ["tw-honeybee", "What rhymes with bee?", "tree", "boy", "car"],
    ["tw-mouse-face", "What rhymes with mouse?", "house", "milk", "hat"],
    ["tw-frog-face", "What rhymes with frog?", "log", "star", "pen"],
    ["tw-kite", "What rhymes with kite?", "light", "cap", "bell"],
    ["tw-sheep", "What rhymes with sheep?", "sleep", "boat", "bag"],
    ["tw-socks", "What rhymes with sock?", "clock", "sun", "cup"],
  ]),
  cards("LITERACY", "Last Letters", "Huruf akhir", [
    ["tw-duck", "Which letter ends duck?", "k", "d", "u"],
    ["tw-lion-face", "Which letter ends lion?", "n", "i", "l"],
    ["tw-pig-face", "Which letter ends pig?", "g", "p", "i"],
    ["tw-shortcake", "Which letter ends cake?", "e", "k", "c"],
    ["tw-goat", "Which letter ends goat?", "t", "a", "g"],
    ["tw-crab", "Which letter ends crab?", "b", "r", "c"],
  ]),
  count("Count the Vegetables", "Kira sayur", [2, 4, 3, 6, 5, 7],
    ["tw-carrot","tw-broccoli","tw-cucumber","tw-corn","tw-potato","tw-onion"], "vegetables"),
  count("Count Garden Bugs", "Kira serangga", [1, 3, 5, 4, 7, 6],
    ["tw-ladybird","tw-honeybee","tw-ant","tw-butterfly","tw-caterpillar","tw-cricket"], "bugs"),
  count("Bakery Counting", "Kira kuih", [3, 5, 6, 7, 8, 9],
    ["tw-croissant","tw-cupcake","tw-cookie","tw-pretzel","tw-doughnut","tw-pancakes"], "treats"),
  count("Traffic Count", "Kira kenderaan", [4, 2, 5, 8, 6, 10],
    ["tw-automobile","tw-delivery-truck","tw-fire-engine","tw-police-car","tw-minibus","tw-tractor"], "vehicles"),
  cards("NUMERACY", "One Before", "Satu sebelumnya", [
    ["tw-balloon", "Which number comes before 3?", "2", "1", "3"],
    ["tw-wrapped-present", "Which number comes before 5?", "4", "3", "5"],
    ["tw-party-popper", "Which number comes before 7?", "6", "5", "7"],
    ["tw-ribbon", "Which number comes before 9?", "8", "7", "9"],
    ["tw-birthday-cake", "Which number comes before 10?", "9", "8", "10"],
    ["tw-circus-tent", "Which number comes before 12?", "11", "10", "12"],
  ]),
  cards("NUMERACY", "Two Steps Ahead", "Tambah dua", [
    ["tw-rocket", "Start at 1. What number is two steps ahead?", "3", "2", "4"],
    ["tw-flying-saucer", "Start at 2. What number is two steps ahead?", "4", "3", "5"],
    ["tw-ringed-planet", "Start at 4. What number is two steps ahead?", "6", "5", "7"],
    ["tw-star", "Start at 5. What number is two steps ahead?", "7", "6", "8"],
    ["tw-earth", "Start at 6. What number is two steps ahead?", "8", "7", "9"],
    ["tw-moon", "Start at 8. What number is two steps ahead?", "10", "9", "11"],
  ]),
  cards("NUMERACY", "Double It", "Gandakan", [
    ["tw-dice", "What is double 1?", "2", "1", "3"],
    ["tw-target", "What is double 2?", "4", "3", "5"],
    ["tw-bowling", "What is double 3?", "6", "5", "7"],
    ["tw-video-game", "What is double 4?", "8", "7", "9"],
    ["tw-table-tennis", "What is double 5?", "10", "9", "11"],
    ["tw-badminton", "What is double 6?", "12", "11", "13"],
  ]),
  cards("NUMERACY", "Number Names", "Nama nombor", [
    ["tw-numbers", "Which number means one?", "1", "0", "2"],
    ["tw-memo", "Which number means three?", "3", "2", "4"],
    ["tw-ledger", "Which number means four?", "4", "3", "5"],
    ["tw-triangular-ruler", "Which number means six?", "6", "5", "7"],
    ["tw-bar-chart", "Which number means eight?", "8", "7", "9"],
    ["tw-pen", "Which number means ten?", "10", "9", "11"],
  ]),
  cards("NUMERACY", "On the Hour", "Baca jam", [
    ["tw-clock-face-one-oclock", "What time does this clock show?", "1 o'clock", "12 o'clock", "2 o'clock"],
    ["tw-clock-face-two-oclock", "What time does this clock show?", "2 o'clock", "1 o'clock", "3 o'clock"],
    ["tw-clock-face-three-oclock", "What time does this clock show?", "3 o'clock", "2 o'clock", "4 o'clock"],
    ["tw-clock-face-five-oclock", "What time does this clock show?", "5 o'clock", "4 o'clock", "6 o'clock"],
    ["tw-clock-face-seven-oclock", "What time does this clock show?", "7 o'clock", "6 o'clock", "8 o'clock"],
    ["tw-clock-face-nine-oclock", "What time does this clock show?", "9 o'clock", "8 o'clock", "10 o'clock"],
  ]),
  listen("COGNITIVE", "Vegetable Garden", "Kenali sayur", [
    ["Find the carrot.", "tw-carrot", "tw-broccoli", "tw-onion"],
    ["Find the broccoli.", "tw-broccoli", "tw-corn", "tw-cucumber"],
    ["Find the corn.", "tw-corn", "tw-onion", "tw-potato"],
    ["Find the onion.", "tw-onion", "tw-cucumber", "tw-carrot"],
    ["Find the cucumber.", "tw-cucumber", "tw-potato", "tw-broccoli"],
    ["Find the potato.", "tw-potato", "tw-carrot", "tw-corn"],
  ]),
  listen("COGNITIVE", "Fruit Detectives", "Detektif buah", [
    ["Which fruit has a spiky crown?", "tw-pineapple", "tw-banana", "tw-cherries"],
    ["Which yellow fruit curves like a smile?", "tw-banana", "tw-cherries", "tw-grapes"],
    ["Find two red fruits joined by their stems.", "tw-cherries", "tw-grapes", "tw-kiwifruit"],
    ["Which fruit grows in a bunch of little purple balls?", "tw-grapes", "tw-kiwifruit", "tw-tangerine"],
    ["Find a green slice with tiny black seeds.", "tw-kiwifruit", "tw-tangerine", "tw-pineapple"],
    ["Find a round fruit with orange skin.", "tw-tangerine", "tw-pineapple", "tw-banana"],
  ]),
  listen("COGNITIVE", "Farm Clues", "Haiwan di ladang", [
    ["Find the animal that moos.", "tw-cow", "tw-sheep", "tw-pig"],
    ["Which animal gives us wool?", "tw-sheep", "tw-pig", "tw-rooster"],
    ["Which animal has a pink snout and says oink?", "tw-pig", "tw-rooster", "tw-horse"],
    ["Which bird says cock-a-doodle-doo?", "tw-rooster", "tw-horse", "tw-duck"],
    ["Which animal wears horseshoes?", "tw-horse", "tw-duck", "tw-cow"],
    ["Who quacks and swims in a pond?", "tw-duck", "tw-cow", "tw-sheep"],
  ]),
  listen("COGNITIVE", "Safari Clues", "Safari haiwan", [
    ["Which animal has a very long neck?", "tw-giraffe", "tw-zebra", "tw-rhinoceros"],
    ["Find the animal with black and white stripes.", "tw-zebra", "tw-rhinoceros", "tw-lion-face"],
    ["Which animal has a horn on its nose?", "tw-rhinoceros", "tw-lion-face", "tw-crocodile"],
    ["Who has a fluffy mane and roars?", "tw-lion-face", "tw-crocodile", "tw-leopard"],
    ["Who has long jaws and swims in rivers?", "tw-crocodile", "tw-leopard", "tw-giraffe"],
    ["Which big cat has spots?", "tw-leopard", "tw-giraffe", "tw-zebra"],
  ]),
  listen("COGNITIVE", "Little Creatures", "Haiwan kecil", [
    ["Who carries a spiral shell?", "tw-snail", "tw-spider", "tw-honeybee"],
    ["Who spins a web?", "tw-spider", "tw-honeybee", "tw-butterfly"],
    ["Who makes honey?", "tw-honeybee", "tw-butterfly", "tw-ladybird"],
    ["Who was once a caterpillar and now has broad wings?", "tw-butterfly", "tw-ladybird", "tw-ant"],
    ["Which tiny beetle has black dots on a red back?", "tw-ladybird", "tw-ant", "tw-snail"],
    ["Who marches in a line to carry crumbs?", "tw-ant", "tw-snail", "tw-spider"],
  ]),
  listen("COGNITIVE", "Tool Box", "Kotak alatan", [
    ["What taps a nail into wood?", "tw-hammer", "tw-scissors", "tw-key"],
    ["What cuts paper into strips?", "tw-scissors", "tw-key", "tw-magnifying-glass"],
    ["What unlocks a door?", "tw-key", "tw-magnifying-glass", "tw-straight-ruler"],
    ["What makes tiny letters look bigger?", "tw-magnifying-glass", "tw-straight-ruler", "tw-paintbrush"],
    ["What measures the length of a pencil?", "tw-straight-ruler", "tw-paintbrush", "tw-hammer"],
    ["Which tool spreads paint on paper?", "tw-paintbrush", "tw-hammer", "tw-scissors"],
  ]),
  listen("COGNITIVE", "Growing a Plant", "Menanam pokok", [
    ["What can we plant in soil to grow a tree?", "tw-chestnut", "tw-seedling", "tw-droplet"],
    ["Find the little sprout with two leaves.", "tw-seedling", "tw-droplet", "tw-sun"],
    ["What can we give a thirsty plant?", "tw-droplet", "tw-sun", "tw-deciduous-tree"],
    ["What gives plants sunlight?", "tw-sun", "tw-deciduous-tree", "tw-fallen-leaf"],
    ["Which plant has grown a thick trunk?", "tw-deciduous-tree", "tw-fallen-leaf", "tw-chestnut"],
    ["Find the brown leaves that fell.", "tw-fallen-leaf", "tw-chestnut", "tw-seedling"],
  ]),
  cards("COGNITIVE", "Animal Homes", "Tempat tinggal haiwan", [
    ["tw-tropical-fish", "Where can this fish swim?", "Coral reef", "Desert", "Tree"],
    ["tw-camel", "Where can this camel walk on sand?", "Desert", "Ocean", "Iceberg"],
    ["tw-bird", "Where might this bird lay eggs?", "Nest", "Fish tank", "Shoe box"],
    ["tw-honeybee", "Where do honeybees store honey?", "Hive", "Pond", "Kennel"],
    ["tw-rabbit", "Where can a wild rabbit hide underground?", "Burrow", "Cloud", "Reef"],
    ["tw-frog-face", "Where can a frog sit on a lily pad?", "Pond", "Shelf", "Desert"],
  ]),
  cards("COGNITIVE", "What Is It Made Of?", "Bahan di sekitar kita", [
    ["tw-newspaper", "What are newspaper pages made of?", "Paper", "Glass", "Metal"],
    ["tw-ice-cube", "What freezes to make ice?", "Water", "Sand", "Wood"],
    ["tw-ball-of-yarn", "What can we knit from yarn?", "Scarf", "Stone", "Fork"],
    ["tw-wood", "What material comes from a tree trunk?", "Wood", "Steel", "Ice"],
    ["tw-canned-food", "What is a food can usually made of?", "Metal", "Wool", "Paper"],
    ["tw-brick", "What can builders make with bricks?", "Wall", "Sock", "Kite"],
  ]),
  cards("COGNITIVE", "Weather Choices", "Pilihan mengikut cuaca", [
    ["tw-cloud-with-rain", "It is raining. What keeps your clothes dry?", "Raincoat", "Shorts", "Sandals"],
    ["tw-sun-with-face", "Which item shades your eyes from bright sun?", "Sunglasses", "Belt", "Socks"],
    ["tw-snowflake", "What keeps your fingers warm in snow?", "Mittens", "Boots", "Scarf"],
    ["tw-wind-blowing-face", "Which toy flies on a string in the wind?", "Kite", "Train", "Doll"],
    ["tw-rainbow", "What colourful arc might appear after sun and rain?", "Rainbow", "Shadow", "Smoke"],
    ["tw-cloud", "What might hide the sun in the sky?", "Cloud", "Puddle", "Grass"],
  ]),
  cards("COMMUNICATION", "Saying Hello", "Memberi salam", [
    ["tw-sunrise", "You meet your teacher in the morning. What can you say?", "Good morning", "Good night", "Bye"],
    ["tw-sun", "You arrive after lunch. How can you greet the class?", "Good afternoon", "Sleep well", "See you later"],
    ["tw-cityscape-at-dusk", "A neighbour visits at sunset. How can you greet them?", "Good evening", "Good morning", "Time to go"],
    ["tw-wave", "A classmate waves from across the room. How can you say hi without words?", "Wave back", "Pack up", "Turn away"],
    ["tw-door", "A guest arrives at your door. What can you say to welcome them?", "Welcome", "See you soon", "I am leaving"],
    ["tw-slightly-smiling-face", "A friend says hello. What can you say back?", "Hi there", "Good night", "I am finished"],
  ]),
  cards("COMMUNICATION", "Meeting Someone New", "Berkenalan", [
    ["tw-child", "You are Sam. How can you introduce yourself?", "I am Sam", "Where is Sam?", "Bye Sam"],
    ["tw-name-badge", "You want to learn a new friend's name. What can you ask?", "What is your name?", "What time is it?", "Where is my bag?"],
    ["tw-handshake", "A new classmate introduces herself. What can you say?", "Nice to meet you", "See you tomorrow", "I lost my pen"],
    ["tw-artist-palette", "You like painting. How can you share that interest?", "I like art", "I like sport", "I like songs"],
    ["tw-soccer-ball", "You want to learn what a friend likes to play. What can you ask?", "What do you play?", "How old are you?", "Do you want lunch?"],
    ["tw-two-women-holding-hands", "How can you introduce your friend Lin to a classmate?", "This is Lin", "Where is Lin?", "Goodbye Lin"],
  ]),
  cards("COMMUNICATION", "Joining a Game", "Sertai permainan", [
    ["tw-basketball-and-hoop", "Children are playing ball. How can you ask to join?", "Can I play too?", "Give me that", "Go away"],
    ["tw-jigsaw-puzzle-piece", "A friend watches you do a puzzle. How can you invite them?", "Want to help?", "Do it for me", "It is mine"],
    ["tw-playing-card-black-joker", "You do not know the rules. What can you ask?", "How do we play?", "Where is lunch?", "Is it sunny?"],
    ["tw-dice", "The game is full. How can you ask about the next round?", "Can I play next?", "Start over now", "Everyone leave"],
    ["tw-teddy-bear", "A friend asks you to play but you want quiet time. What can you say?", "Maybe later", "You are silly", "Go home"],
    ["tw-trophy", "The other team wins. What can you say to congratulate them?", "Well played", "You cheated", "I quit"],
  ]),
  cards("COMMUNICATION", "Personal Space", "Ruang peribadi", [
    ["tw-people-hugging", "You want to hug a friend. What can you ask first?", "Want a hug?", "Hold still", "Come now"],
    ["tw-raised-hand", "Someone wants a hug. You prefer a wave. What can you say?", "Let's wave instead", "Yes please", "Hug me"],
    ["tw-chair", "A friend asks for more space. What can you do?", "Move back", "Move closer", "Pull their chair"],
    ["tw-camera", "You want a photo of a friend. What should you ask?", "May I take a photo?", "Are you hungry?", "What is this?"],
    ["tw-school-satchel", "You need a pen from a friend's bag. What can you ask?", "May I borrow a pen?", "Is that blue?", "Where is school?"],
    ["tw-raised-hand-with-fingers-splayed", "You offer a high five. Your friend says no. What now?", "Lower my hand", "Grab their hand", "Ask again and again"],
  ]),
  cards("COMMUNICATION", "Noticing Others", "Prihatin terhadap orang lain", [
    ["tw-crying-face", "A friend is crying. How can you check on them?", "Are you okay?", "Why so slow?", "Is that mine?"],
    ["tw-books", "Someone drops their books. How can you offer help?", "Can I pick them up?", "Can I keep them?", "Can I go first?"],
    ["tw-face-with-party-horn-and-party-hat", "It is a classmate's birthday. What do you say?", "Happy birthday", "Good night", "I am tired"],
    ["tw-face-with-thermometer", "A friend is home sick. What message might cheer them up?", "Get well soon", "Hurry up", "Give me that"],
    ["tw-standing-person", "A child is alone at lunch. How can you offer company?", "Want to sit with us?", "Leave now", "Move away"],
    ["tw-clapping", "A friend finishes a hard task. How can you encourage them?", "You did it", "Too slow", "Give up"],
  ]),
  listen("COMMUNICATION", "Signs and Gestures", "Isyarat dan gerak badan", [
    ["Show me a thumbs up.", "tw-thumbs-up-sign", "tw-thumbs-down-sign", "tw-quiet"],
    ["Show me a thumbs down.", "tw-thumbs-down-sign", "tw-wave", "tw-clapping"],
    ["Show me a wave.", "tw-wave", "tw-quiet", "tw-hand-up"],
    ["Show me a sign for quiet.", "tw-quiet", "tw-clapping", "tw-thumbs-up-sign"],
    ["Show me clapping hands.", "tw-clapping", "tw-hand-up", "tw-thumbs-down-sign"],
    ["Show me a raised hand.", "tw-hand-up", "tw-thumbs-up-sign", "tw-wave"],
  ]),
  cards("COMMUNICATION", "When I Do Not Understand", "Apabila saya kurang faham", [
    ["tw-ear", "You missed the last word. What can you ask?", "Say it again please", "I am done", "See you"],
    ["tw-turtle", "Someone speaks too fast. What can you ask?", "Slower please", "Faster please", "Louder please"],
    ["tw-speaker", "The speaker is too quiet. What can you ask?", "Louder please", "Quieter please", "Speak faster"],
    ["tw-world-map", "You cannot find the art room. What can you ask?", "Where is art class?", "What is art?", "What colour is it?"],
    ["tw-open-book", "A word is new to you. What can you ask?", "What does it mean?", "What time is it?", "Is this mine?"],
    ["tw-eyes", "You want to see how to fold paper. What can you ask?", "Can you show me?", "Can I go out?", "Is it lunchtime?"],
  ]),
  cards("COMMUNICATION", "Phone Manners", "Adab menelefon", [
    ["tw-telephone", "Grandma calls. How can you answer?", "Hello Grandma", "Goodbye Grandma", "I am leaving"],
    ["tw-speaking", "You call your aunt. Your name is Jo. How do you tell her who is calling?", "This is Jo", "Who is Jo?", "Where is Jo?"],
    ["tw-speaker-with-three-sound-waves", "You cannot hear the caller. What can you say?", "I cannot hear you", "I am full", "I see you"],
    ["tw-hourglass-with-flowing-sand", "You need a moment to get Dad. What can you say?", "Please wait", "Go outside", "Call everyone"],
    ["tw-memo", "The caller asks you to pass on a message. What can help you remember?", "Write it down", "Close my eyes", "Erase it"],
    ["tw-mobile-phone", "You are ready to end the call. What can you say?", "Bye for now", "Hello again", "Who is there?"],
  ]),
  cards("LIVING_SKILLS", "At the Market", "Di pasar", [
    ["tw-memo", "What helps you remember what to buy?", "Shopping list", "Toy", "Shoe"],
    ["tw-shopping-cart", "Where can you put groceries as you shop?", "Cart", "Floor", "Window"],
    ["tw-leafy-green", "Which section sells lettuce?", "Vegetables", "Toys", "Clothes"],
    ["tw-label", "Where can you check the price?", "Price tag", "Ceiling", "Door"],
    ["tw-money-bag", "At the checkout what can you use to pay?", "Money", "Leaf", "Ribbon"],
    ["tw-receipt", "What paper shows what you paid?", "Receipt", "Map", "Menu"],
  ]),
  cards("LIVING_SKILLS", "Brushing Teeth", "Memberus gigi", [
    ["tw-tooth", "What do we brush inside our mouths?", "Teeth", "Fingers", "Ears"],
    ["tw-toothbrush", "What do you put on a toothbrush to clean your teeth?", "Toothpaste", "Shampoo", "Paint"],
    ["tw-water-tap", "What can rinse the brush after use?", "Water", "Juice", "Milk"],
    ["tw-glass-of-milk", "Where can you stand a toothbrush upright?", "Clean cup", "Shoe", "Pocket"],
    ["tw-boy", "Whose toothbrush should you use?", "My own", "A friend's", "My brother's"],
    ["tw-crescent-moon", "What can you do for your teeth before bed?", "Brush them", "Eat sweets", "Drink soda"],
  ]),
  listen("LIVING_SKILLS", "Bathroom Basics", "Di bilik mandi", [
    ["Find the soap.", "tw-bar-of-soap", "tw-roll-of-paper", "tw-bathtub"],
    ["Find the roll of paper.", "tw-roll-of-paper", "tw-shower", "tw-toilet"],
    ["Find the shower.", "tw-shower", "tw-bathtub", "tw-mirror"],
    ["Find the bathtub.", "tw-bathtub", "tw-toilet", "tw-bar-of-soap"],
    ["Find the toilet.", "tw-toilet", "tw-mirror", "tw-roll-of-paper"],
    ["Find the mirror.", "tw-mirror", "tw-bar-of-soap", "tw-shower"],
  ]),
  cards("LIVING_SKILLS", "On the Bus", "Menaiki bas", [
    ["tw-bus-stop", "Where do you wait for the bus?", "Bus stop", "Kitchen", "Bedroom"],
    ["tw-ticket", "What can you show to prove you paid for a ride?", "Ticket", "Sock", "Spoon"],
    ["tw-door", "Who gets off before you step on?", "People leaving", "People waiting", "People at home"],
    ["tw-seat", "Which place is meant for sitting?", "Seat", "Step", "Aisle"],
    ["tw-school-satchel", "Where can a small bag go to keep the aisle clear?", "On my lap", "Across the aisle", "In the doorway"],
    ["tw-bell", "What can you press to request your stop?", "Stop button", "Window", "Seat"],
  ]),
  listen("LIVING_SKILLS", "Around Town", "Di sekitar bandar", [
    ["Where can you see a doctor?", "tw-hospital", "tw-school", "tw-hotel"],
    ["Where can you go to class?", "tw-school", "tw-bank", "tw-stadium"],
    ["Where can you save money?", "tw-bank", "tw-hotel", "tw-house-building"],
    ["Where can you rent a room for the night?", "tw-hotel", "tw-stadium", "tw-hospital"],
    ["Where can you watch a big football match?", "tw-stadium", "tw-house-building", "tw-school"],
    ["Where can you live with your family?", "tw-house-building", "tw-hospital", "tw-bank"],
  ]),
  cards("LIVING_SKILLS", "Laundry Day", "Hari membasuh pakaian", [
    ["tw-basket", "Where can dirty clothes wait for washing?", "Laundry basket", "Bookshelf", "Lunch box"],
    ["tw-jeans", "What should you empty before washing jeans?", "Pockets", "Shelves", "Cups"],
    ["tw-socks", "Which clothes do we match in pairs after washing?", "Socks", "Shirts", "Jackets"],
    ["tw-blouse", "What can we do with wet clothes after washing?", "Hang to dry", "Pack away wet", "Put on bed"],
    ["tw-necktie", "What can hold a clean shirt in a closet?", "Hanger", "Spoon", "Plate"],
    ["tw-shorts", "How can you make clean shorts fit neatly in a drawer?", "Fold them", "Wet them", "Drop them"],
  ]),
  cards("LIVING_SKILLS", "Tidy My Room", "Kemas bilik saya", [
    ["tw-teddy-bear", "Where can a teddy go after playtime?", "Toy box", "Sink", "Bin"],
    ["tw-bed", "Where does a pillow belong?", "On the bed", "In the bin", "Under a chair"],
    ["tw-wastebasket", "Where does a used tissue go?", "Bin", "Bed", "Table"],
    ["tw-broom", "What can sweep crumbs off the floor?", "Broom", "Fork", "Pillow"],
    ["tw-sponge", "What can wipe a sticky desk?", "Damp sponge", "Notebook", "Sock"],
    ["tw-books", "Where can you line up your storybooks?", "Shelf", "Bath", "Laundry basket"],
  ]),
  cards("LIVING_SKILLS", "People Who Help", "Orang yang membantu", [
    ["tw-stethoscope", "Who can check you when you feel sick?", "Doctor", "Baker", "Driver"],
    ["tw-closed-book", "Who helps you borrow a library book?", "Librarian", "Farmer", "Pilot"],
    ["tw-fire-engine", "Who puts out fires?", "Firefighter", "Chef", "Tailor"],
    ["tw-baguette-bread", "Who makes loaves of bread?", "Baker", "Dentist", "Painter"],
    ["tw-envelope", "Who delivers letters to homes?", "Mail carrier", "Singer", "Coach"],
    ["tw-tooth", "Who checks your teeth?", "Dentist", "Bus driver", "Teacher"],
  ]),
];
