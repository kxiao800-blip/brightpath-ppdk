import { isUploadedImageUrl } from "./image-upload";

/**
 * Preset picture library (T8.4): teacher-created content may reference
 * the self-drawn SVGs or our uploaded course pictures. One shared allow-list
 * means the content editor's picker and the server-side validator can never
 * drift apart, and no external image URL can slip into a child's activity.
 */

export interface GalleryImage {
  id: string;
  label: string;
  url: string;
}

export const GALLERY_IMAGES: GalleryImage[] = [
  { id: "apple", label: "Apple", url: "/gallery/apple.svg" },
  { id: "baby", label: "Baby", url: "/gallery/baby.svg" },
  { id: "bag", label: "Bag", url: "/gallery/bag.svg" },
  { id: "ball", label: "Ball", url: "/gallery/ball.svg" },
  { id: "car", label: "Car", url: "/gallery/car.svg" },
  { id: "cat", label: "Cat", url: "/gallery/cat.svg" },
  { id: "circle", label: "Circle", url: "/gallery/circle.svg" },
  { id: "cup", label: "Cup", url: "/gallery/cup.svg" },
  { id: "dog", label: "Dog", url: "/gallery/dog.svg" },
  { id: "father", label: "Father", url: "/gallery/father.svg" },
  { id: "fish", label: "Fish", url: "/gallery/fish.svg" },
  { id: "flower", label: "Flower", url: "/gallery/flower.svg" },
  { id: "letter-a", label: "Letter A", url: "/gallery/letter-a.svg" },
  { id: "letter-b", label: "Letter B", url: "/gallery/letter-b.svg" },
  { id: "letter-c", label: "Letter C", url: "/gallery/letter-c.svg" },
  { id: "mother", label: "Mother", url: "/gallery/mother.svg" },
  { id: "puzzle-jungle", label: "Jungle scene", url: "/gallery/puzzle-jungle.svg" },
  { id: "puzzle-sea", label: "Sea scene", url: "/gallery/puzzle-sea.svg" },
  { id: "puzzle-space", label: "Space scene", url: "/gallery/puzzle-space.svg" },
  { id: "shoe", label: "Shoe", url: "/gallery/shoe.svg" },
  { id: "spoon", label: "Spoon", url: "/gallery/spoon.svg" },
  { id: "square", label: "Square", url: "/gallery/square.svg" },
  { id: "star", label: "Star", url: "/gallery/star.svg" },
  { id: "sun", label: "Sun", url: "/gallery/sun.svg" },
  { id: "triangle", label: "Triangle", url: "/gallery/triangle.svg" },
];

const GALLERY_URLS = new Set(GALLERY_IMAGES.map((image) => image.url));

export function isGalleryImageUrl(url: string | null | undefined): boolean {
  return typeof url === "string" && GALLERY_URLS.has(url);
}

export function isContentImageUrl(url: string | null | undefined): boolean {
  return isGalleryImageUrl(url) || isUploadedImageUrl(url);
}
