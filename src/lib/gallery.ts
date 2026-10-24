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
