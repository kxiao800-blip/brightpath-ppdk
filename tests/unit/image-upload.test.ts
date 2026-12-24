import { unlink } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signStaffSession, signStudentSession } from "@/lib/jwt";
import { POST } from "@/app/api/teacher/images/route";
import { GET } from "@/app/media/[filename]/route";
import { normalizeContent } from "@/lib/services/content";
import { isContentImageUrl } from "@/lib/gallery";
import { MAX_IMAGE_BYTES } from "@/lib/image-upload";
import { contentAssetUrls } from "@/lib/offline/cache";

const storage = vi.hoisted(() => ({ put: vi.fn(), head: vi.fn() }));
vi.mock("@vercel/blob", () => ({
  ...storage, BlobNotFoundError: class BlobNotFoundError extends Error {},
}));
vi.mock("@/lib/db", () => ({}));
const filename = "239ff902-ed53-44a9-bad9-5d1b20d24c6c.png";
const mediaUrl = `/media/${filename}`;
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]);

beforeEach(() => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("JWT_SECRET", "test-only-upload-secret-with-enough-entropy");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-only-blob-token");
  storage.put.mockReset().mockResolvedValue({});
  storage.head.mockReset().mockResolvedValue({
    url: "https://example.public.blob.vercel-storage.com/teacher-images/test.png",
    contentType: "image/png", size: png.length,
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

async function request(file?: File, role: "teacher" | "admin" | "student" = "teacher") {
  const token = role === "student"
    ? await signStudentSession({ studentId: "test", bindingId: "test" })
    : await signStaffSession({ userId: "test", email: "test@example.test", role });
  const form = new FormData();
  if (file) form.set("file", file);
  return new Request("https://example.test/api/teacher/images", {
    method: "POST", headers: { authorization: `Bearer ${token}` }, body: form,
  });
}

describe("authenticated picture uploads", () => {
  it("stores and serves local uploads without cloud access", async () => {
    vi.stubEnv("VERCEL", undefined);
    const response = await POST(await request(new File([png], "local.png", { type: "image/png" })));
    expect(response.status).toBe(201);
    const { url } = await response.json();
    expect(url).toMatch(/^\/media\/[0-9a-f-]+\.png$/);
    const name = url.slice("/media/".length);
    try {
      const image = await GET(new Request("http://localhost" + url), { params: Promise.resolve({ filename: name }) });
      expect(new Uint8Array(await image.arrayBuffer())).toEqual(png);
      expect(storage.put).not.toHaveBeenCalled();
      expect(storage.head).not.toHaveBeenCalled();
    } finally {
      await unlink("local-uploads/" + name);
    }
  });
  it("rejects anonymous and student uploads without touching storage", async () => {
    expect((await POST(new Request("https://example.test", { method: "POST" }))).status).toBe(401);
    expect((await POST(await request(undefined, "student"))).status).toBe(403);
    expect(storage.put).not.toHaveBeenCalled();
  });
  it.each(["teacher", "admin"] as const)("lets a %s upload and returns an offline-compatible URL", async (role) => {
    const response = await POST(await request(new File([png], "private-name.png", { type: "image/png" }), role));
    expect(response.status).toBe(201);
    const { url } = await response.json();
    expect(isContentImageUrl(url)).toBe(true);
    expect(url).toMatch(/^\/media\/[0-9a-f-]+\.png$/);
    expect(url).not.toContain("private-name");
    expect(storage.put.mock.calls[0][0]).toBe(url.replace("/media/", "teacher-images/"));
    expect(storage.put.mock.calls[0][2]).toMatchObject({ access: "public", addRandomSuffix: false });
  });
  it("keeps the library usable while upload storage is unconfigured", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    expect((await POST(await request())).status).toBe(503);
    expect(isContentImageUrl("/gallery/cat.jpg")).toBe(true);
    expect(storage.put).not.toHaveBeenCalled();
  });
  it("rejects missing, empty and oversized pictures", async () => {
    expect((await POST(await request())).status).toBe(400);
    expect((await POST(await request(new File([], "empty.png", { type: "image/png" })))).status).toBe(400);
    expect((await POST(await request(new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "big.png", { type: "image/png" })))).status).toBe(413);
    expect(storage.put).not.toHaveBeenCalled();
  });
  it("rejects SVG and files disguised as PNG", async () => {
    expect((await POST(await request(new File(["<svg/>"], "picture.svg", { type: "image/svg+xml" })))).status).toBe(415);
    expect((await POST(await request(new File(["<script/>"], "fake.png", { type: "image/png" })))).status).toBe(415);
    expect(storage.put).not.toHaveBeenCalled();
  });
  it("does not expose credential-bearing storage errors", async () => {
    storage.put.mockRejectedValue(new Error("secret-provider-details"));
    const response = await POST(await request(new File([png], "test.png", { type: "image/png" })));
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret-provider-details");
  });
});

describe("course images and offline cache", () => {
  it("accepts uploads as question and answer pictures", () => {
    expect(normalizeContent({ titleEn: "Uploaded pairs", engineType: "PAIRING", groups: [
      { promptEn: "Pick the picture", imageUrl: mediaUrl, options: [
        { imageUrl: mediaUrl, correct: true }, { imageUrl: "/gallery/cat.jpg", correct: false },
      ] },
    ] }).ok).toBe(true);
  });
  it.each(["https://evil.test/photo.png", "//evil.test/photo.png", "/media/../secret.png", `${mediaUrl}?other=1`, "/media/not-a-real-upload.svg"])("rejects unsupported image URL %s", (url) => {
    expect(isContentImageUrl(url)).toBe(false);
  });
  it("includes uploads in an offline course download", () => {
    expect(contentAssetUrls({ items: [{ imageUrl: mediaUrl, audioUrl: null }] } as Parameters<typeof contentAssetUrls>[0])).toContain(mediaUrl);
  });
  it("serves media with immutable caching for offline reuse", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(png)));
    const response = await GET(new Request(`https://example.test${mediaUrl}`), { params: Promise.resolve({ filename }) });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(storage.head).toHaveBeenCalledWith(`teacher-images/${filename}`, expect.any(Object));
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(png);
  });
  it("rejects path traversal before contacting storage", async () => {
    const response = await GET(new Request("https://example.test/media/bad"), { params: Promise.resolve({ filename: "../secret" }) });
    expect(response.status).toBe(404);
    expect(storage.head).not.toHaveBeenCalled();
  });
});
