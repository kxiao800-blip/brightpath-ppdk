import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GALLERY_CATEGORIES,
  GALLERY_IMAGES,
  isContentImageUrl,
  isGalleryImageUrl,
} from "@/lib/gallery";

/**
 * T1.4 acceptance at the source level: the preset library is large enough,
 * every entry points at a real bundled file, categories are usable in the
 * teacher picker, and the offline shell precaches the whole library. The
 * browser pass checks how the pictures actually look.
 */

const root = process.cwd();
const sw = readFileSync(resolve(root, "public/sw.js"), "utf8");

function publicPath(url: string): string {
  return resolve(root, "public", url.replace(/^\//, ""));
}

describe("preset picture library (T1.4)", () => {
  it("bundles at least 56 pictures across all categories", () => {
    expect(GALLERY_IMAGES.length).toBeGreaterThanOrEqual(56);
    for (const category of GALLERY_CATEGORIES) {
      expect(
        GALLERY_IMAGES.filter((image) => image.category === category.id).length,
        category.id,
      ).toBeGreaterThan(0);
    }
    expect(GALLERY_IMAGES.filter((image) => image.category === "shapes").length).toBeGreaterThanOrEqual(8);
    expect(GALLERY_IMAGES.filter((image) => image.category === "animals").length).toBeGreaterThanOrEqual(8);
    expect(GALLERY_IMAGES.filter((image) => image.category === "food").length).toBeGreaterThanOrEqual(6);
  });

  it("has unique ids and reachable files under public/gallery", () => {
    const ids = GALLERY_IMAGES.map((image) => image.id);
    expect(new Set(ids).size).toBe(ids.length);
    const urls = GALLERY_IMAGES.map((image) => image.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const image of GALLERY_IMAGES) {
      expect(image.url.startsWith("/gallery/"), image.id).toBe(true);
      const file = publicPath(image.url);
      expect(existsSync(file), image.url).toBe(true);
      expect(statSync(file).size, image.url).toBeGreaterThan(0);
    }
  });

  it("keeps every picture lightweight enough for a classroom tablet", () => {
    for (const image of GALLERY_IMAGES) {
      expect(statSync(publicPath(image.url)).size, image.url).toBeLessThan(200 * 1024);
    }
  });

  it("precaches every library picture in the offline shell", () => {
    const entries = new Set(
      [...sw.matchAll(/^\s*"(\/[^"]*)",\s*$/gm)].map((match) => match[1]),
    );
    for (const image of GALLERY_IMAGES) {
      expect(entries.has(image.url), image.url).toBe(true);
    }
  });

  it("only accepts bundled or teacher-uploaded pictures as content", () => {
    expect(isGalleryImageUrl("/gallery/cat.jpg")).toBe(true);
    expect(isContentImageUrl("/gallery/cat.jpg")).toBe(true);
    expect(isContentImageUrl("https://example.com/cat.jpg")).toBe(false);
    expect(isContentImageUrl("/gallery/../../etc/passwd")).toBe(false);
  });
});
