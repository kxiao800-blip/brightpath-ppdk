/** Shared upload limits. Storage credentials stay in server routes. */
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export const MEDIA_FILENAME = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|webp)$/;

export function isUploadedImageUrl(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("/media/") &&
    MEDIA_FILENAME.test(value.slice("/media/".length));
}

/** A profile photo must be an uploaded image; null clears it. */
export function isPhotoUrlOrNull(value: unknown): value is string | null {
  return value === null || isUploadedImageUrl(value);
}

/** Reject files whose actual signature disagrees with their declared MIME type. */
export function matchesImageType(bytes: Uint8Array, type: string): boolean {
  if (type === "image/png") {
    return [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b);
  }
  if (type === "image/jpeg") {
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  }
  if (type === "image/webp") {
    return bytes.length >= 12 &&
      new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
      new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
  }
  return false;
}
