import { isUploadedImageUrl } from "./image-upload";

/**
 * Preset picture library (T1.4 / T8.4): teacher-created content may reference
 * these bundled classroom pictures or our uploaded course pictures. One shared
 * allow-list means the content editor's picker and the server-side validator can
 * never drift apart, and no external image URL can slip into a child's activity.
 *
 * Photographs are 512px JPEG on pure white; 3D characters and shape icons are
 * 320px/512px PNG with transparency so they sit cleanly on the app's cards.
 */

export type GalleryCategory =
  | "animals"
  | "food"
  | "things"
  | "people"
  | "body"
  | "feelings"
  | "nature"
  | "home"
  | "shapes"
  | "numbers"
  | "letters"
  | "puzzles";

export interface GalleryImage {
  id: string;
  label: string;
  url: string;
  category: GalleryCategory;
}

export const GALLERY_CATEGORIES: ReadonlyArray<{
  id: GalleryCategory;
  label: string;
}> = [
  { id: "animals", label: "Animals" },
  { id: "food", label: "Food & drink" },
  { id: "things", label: "Things we use" },
  { id: "people", label: "Family & people" },
  { id: "body", label: "My body" },
  { id: "feelings", label: "Feelings" },
  { id: "nature", label: "Nature" },
  { id: "home", label: "At home" },
  { id: "shapes", label: "Shapes" },
  { id: "numbers", label: "Number pictures" },
  { id: "letters", label: "Letters" },
  { id: "puzzles", label: "Puzzle scenes" },
];

export const GALLERY_IMAGES: GalleryImage[] = [
  // Animals
  { id: "cat", label: "Cat", url: "/gallery/cat.jpg", category: "animals" },
  { id: "dog", label: "Dog", url: "/gallery/dog.jpg", category: "animals" },
  { id: "fish", label: "Fish", url: "/gallery/fish.jpg", category: "animals" },
  { id: "bird", label: "Bird", url: "/gallery/bird.jpg", category: "animals" },
  { id: "rabbit", label: "Rabbit", url: "/gallery/rabbit.jpg", category: "animals" },
  { id: "elephant", label: "Elephant", url: "/gallery/elephant.jpg", category: "animals" },
  { id: "lion", label: "Lion", url: "/gallery/lion.jpg", category: "animals" },
  { id: "frog", label: "Frog", url: "/gallery/frog.jpg", category: "animals" },
  { id: "butterfly", label: "Butterfly", url: "/gallery/butterfly.jpg", category: "animals" },

  // Food & drink
  { id: "apple", label: "Apple", url: "/gallery/apple.jpg", category: "food" },
  { id: "banana", label: "Banana", url: "/gallery/banana.jpg", category: "food" },
  { id: "orange", label: "Orange", url: "/gallery/orange.jpg", category: "food" },
  { id: "bread", label: "Bread", url: "/gallery/bread.jpg", category: "food" },
  { id: "milk", label: "Milk", url: "/gallery/milk.jpg", category: "food" },
  { id: "egg", label: "Egg", url: "/gallery/egg.jpg", category: "food" },
  { id: "rice", label: "Rice", url: "/gallery/rice.jpg", category: "food" },

  // Things we use
  { id: "ball", label: "Ball", url: "/gallery/ball.jpg", category: "things" },
  { id: "bag", label: "Bag", url: "/gallery/bag.jpg", category: "things" },
  { id: "cup", label: "Cup", url: "/gallery/cup.jpg", category: "things" },
  { id: "spoon", label: "Spoon", url: "/gallery/spoon.jpg", category: "things" },
  { id: "shoe", label: "Shoe", url: "/gallery/shoe.jpg", category: "things" },
  { id: "pencil", label: "Pencil", url: "/gallery/pencil.jpg", category: "things" },
  { id: "book", label: "Book", url: "/gallery/book.jpg", category: "things" },
  { id: "chair", label: "Chair", url: "/gallery/chair.jpg", category: "things" },
  { id: "table", label: "Table", url: "/gallery/table.jpg", category: "things" },
  { id: "shirt", label: "Shirt", url: "/gallery/shirt.jpg", category: "things" },
  { id: "hat", label: "Hat", url: "/gallery/hat.jpg", category: "things" },
  { id: "socks", label: "Socks", url: "/gallery/socks.jpg", category: "things" },
  { id: "car", label: "Car", url: "/gallery/car.jpg", category: "things" },

  // Family & people
  { id: "mother", label: "Mother", url: "/gallery/mother.png", category: "people" },
  { id: "father", label: "Father", url: "/gallery/father.png", category: "people" },
  { id: "baby", label: "Baby", url: "/gallery/baby.png", category: "people" },
  { id: "boy", label: "Boy", url: "/gallery/boy.png", category: "people" },
  { id: "girl", label: "Girl", url: "/gallery/girl.png", category: "people" },

  // My body
  { id: "hand", label: "Hand", url: "/gallery/hand.png", category: "body" },
  { id: "eye", label: "Eye", url: "/gallery/eye.png", category: "body" },
  { id: "ear", label: "Ear", url: "/gallery/ear.png", category: "body" },
  { id: "nose", label: "Nose", url: "/gallery/nose.png", category: "body" },

  // Feelings
  { id: "happy", label: "Happy", url: "/gallery/happy.png", category: "feelings" },
  { id: "sad", label: "Sad", url: "/gallery/sad.png", category: "feelings" },

  // Nature
  { id: "sun", label: "Sun", url: "/gallery/sun.png", category: "nature" },
  { id: "flower", label: "Flower", url: "/gallery/flower.png", category: "nature" },
  { id: "star", label: "Star", url: "/gallery/star.png", category: "nature" },
  { id: "cloud", label: "Cloud", url: "/gallery/cloud.png", category: "nature" },
  { id: "rain", label: "Rain", url: "/gallery/rain.png", category: "nature" },
  { id: "tree", label: "Tree", url: "/gallery/tree.png", category: "nature" },

  // At home
  { id: "door", label: "Door", url: "/gallery/door.png", category: "home" },
  { id: "window", label: "Window", url: "/gallery/window.png", category: "home" },

  // Shapes
  { id: "circle", label: "Circle", url: "/gallery/circle.png", category: "shapes" },
  { id: "square", label: "Square", url: "/gallery/square.png", category: "shapes" },
  { id: "triangle", label: "Triangle", url: "/gallery/triangle.png", category: "shapes" },
  { id: "rectangle", label: "Rectangle", url: "/gallery/rectangle.png", category: "shapes" },
  { id: "oval", label: "Oval", url: "/gallery/oval.png", category: "shapes" },
  { id: "diamond", label: "Diamond", url: "/gallery/diamond.png", category: "shapes" },
  { id: "heart", label: "Heart", url: "/gallery/heart.png", category: "shapes" },
  { id: "pentagon", label: "Pentagon", url: "/gallery/pentagon.png", category: "shapes" },
  { id: "hexagon", label: "Hexagon", url: "/gallery/hexagon.png", category: "shapes" },
  { id: "octagon", label: "Octagon", url: "/gallery/octagon.png", category: "shapes" },
  { id: "crescent", label: "Crescent", url: "/gallery/crescent.png", category: "shapes" },
  { id: "kite", label: "Kite", url: "/gallery/kite.png", category: "shapes" },
  { id: "semicircle", label: "Semicircle", url: "/gallery/semicircle.png", category: "shapes" },
  { id: "trapezoid", label: "Trapezoid", url: "/gallery/trapezoid.png", category: "shapes" },
  { id: "parallelogram", label: "Parallelogram", url: "/gallery/parallelogram.png", category: "shapes" },

  // Letters
  { id: "letter-a", label: "Letter A", url: "/gallery/letter-a.svg", category: "letters" },
  { id: "letter-b", label: "Letter B", url: "/gallery/letter-b.svg", category: "letters" },
  { id: "letter-c", label: "Letter C", url: "/gallery/letter-c.svg", category: "letters" },
  { id: "letter-d", label: "Letter D", url: "/gallery/letter-d.svg", category: "letters" },
  { id: "letter-e", label: "Letter E", url: "/gallery/letter-e.svg", category: "letters" },
  { id: "letter-f", label: "Letter F", url: "/gallery/letter-f.svg", category: "letters" },

  { id: "letter-g", label: "Letter G", url: "/gallery/letter-g.svg", category: "letters" },
  { id: "letter-h", label: "Letter H", url: "/gallery/letter-h.svg", category: "letters" },
  { id: "letter-i", label: "Letter I", url: "/gallery/letter-i.svg", category: "letters" },
  { id: "letter-j", label: "Letter J", url: "/gallery/letter-j.svg", category: "letters" },
  { id: "letter-k", label: "Letter K", url: "/gallery/letter-k.svg", category: "letters" },
  { id: "letter-l", label: "Letter L", url: "/gallery/letter-l.svg", category: "letters" },
  { id: "letter-m", label: "Letter M", url: "/gallery/letter-m.svg", category: "letters" },
  { id: "letter-n", label: "Letter N", url: "/gallery/letter-n.svg", category: "letters" },
  { id: "letter-o", label: "Letter O", url: "/gallery/letter-o.svg", category: "letters" },
  { id: "letter-p", label: "Letter P", url: "/gallery/letter-p.svg", category: "letters" },
  { id: "letter-q", label: "Letter Q", url: "/gallery/letter-q.svg", category: "letters" },
  { id: "letter-r", label: "Letter R", url: "/gallery/letter-r.svg", category: "letters" },
  { id: "letter-s", label: "Letter S", url: "/gallery/letter-s.svg", category: "letters" },
  { id: "letter-t", label: "Letter T", url: "/gallery/letter-t.svg", category: "letters" },
  { id: "letter-u", label: "Letter U", url: "/gallery/letter-u.svg", category: "letters" },
  { id: "letter-v", label: "Letter V", url: "/gallery/letter-v.svg", category: "letters" },
  { id: "letter-w", label: "Letter W", url: "/gallery/letter-w.svg", category: "letters" },
  { id: "letter-x", label: "Letter X", url: "/gallery/letter-x.svg", category: "letters" },
  { id: "letter-y", label: "Letter Y", url: "/gallery/letter-y.svg", category: "letters" },
  { id: "letter-z", label: "Letter Z", url: "/gallery/letter-z.svg", category: "letters" },
  { id: "pattern-1", label: "Pattern 1", url: "/gallery/pattern-1.svg", category: "shapes" },
  { id: "pattern-2", label: "Pattern 2", url: "/gallery/pattern-2.svg", category: "shapes" },
  { id: "pattern-3", label: "Pattern 3", url: "/gallery/pattern-3.svg", category: "shapes" },
  { id: "pattern-4", label: "Pattern 4", url: "/gallery/pattern-4.svg", category: "shapes" },
  { id: "pattern-5", label: "Pattern 5", url: "/gallery/pattern-5.svg", category: "shapes" },
  { id: "pattern-6", label: "Pattern 6", url: "/gallery/pattern-6.svg", category: "shapes" },
  { id: "plus-1-1", label: "1 + 1", url: "/gallery/plus-1-1.svg", category: "numbers" },
  { id: "plus-1-2", label: "1 + 2", url: "/gallery/plus-1-2.svg", category: "numbers" },
  { id: "plus-2-2", label: "2 + 2", url: "/gallery/plus-2-2.svg", category: "numbers" },
  { id: "plus-3-2", label: "3 + 2", url: "/gallery/plus-3-2.svg", category: "numbers" },
  { id: "plus-4-2", label: "4 + 2", url: "/gallery/plus-4-2.svg", category: "numbers" },
  { id: "plus-4-3", label: "4 + 3", url: "/gallery/plus-4-3.svg", category: "numbers" },
  { id: "plus-5-3", label: "5 + 3", url: "/gallery/plus-5-3.svg", category: "numbers" },
  { id: "plus-5-5", label: "5 + 5", url: "/gallery/plus-5-5.svg", category: "numbers" },
  { id: "minus-2-1", label: "2 - 1", url: "/gallery/minus-2-1.svg", category: "numbers" },
  { id: "minus-3-1", label: "3 - 1", url: "/gallery/minus-3-1.svg", category: "numbers" },
  { id: "minus-4-2", label: "4 - 2", url: "/gallery/minus-4-2.svg", category: "numbers" },
  { id: "minus-5-2", label: "5 - 2", url: "/gallery/minus-5-2.svg", category: "numbers" },
  { id: "minus-6-2", label: "6 - 2", url: "/gallery/minus-6-2.svg", category: "numbers" },
  { id: "minus-7-3", label: "7 - 3", url: "/gallery/minus-7-3.svg", category: "numbers" },
  { id: "minus-8-2", label: "8 - 2", url: "/gallery/minus-8-2.svg", category: "numbers" },
  { id: "minus-10-3", label: "10 - 3", url: "/gallery/minus-10-3.svg", category: "numbers" },

  // Puzzle scenes
  { id: "puzzle-jungle", label: "Jungle scene", url: "/gallery/puzzle-jungle.jpg", category: "puzzles" },
  { id: "puzzle-sea", label: "Sea scene", url: "/gallery/puzzle-sea.jpg", category: "puzzles" },
  { id: "puzzle-space", label: "Space scene", url: "/gallery/puzzle-space.jpg", category: "puzzles" },
];

const GALLERY_URLS = new Set(GALLERY_IMAGES.map((image) => image.url));

export function isGalleryImageUrl(url: string | null | undefined): boolean {
  return typeof url === "string" && GALLERY_URLS.has(url);
}

export function isContentImageUrl(url: string | null | undefined): boolean {
  return isGalleryImageUrl(url) || isUploadedImageUrl(url);
}
