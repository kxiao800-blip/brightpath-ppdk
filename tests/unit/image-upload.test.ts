import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signStaffSession, signStudentSession } from "@/lib/jwt";
import { POST } from "@/app/api/teacher/images/route";
import { GET } from "@/app/media/[filename]/route";
import { normalizeContent } from "@/lib/services/content";
import { isContentImageUrl } from "@/lib/gallery";
import { MAX_IMAGE_BYTES } from "@/lib/image-upload";
import { contentAssetUrls } from "@/lib/offline/cache";

const blob = vi.hoisted(() => ({ put: vi.fn(), head: vi.fn() }));
vi.mock("@vercel/blob", () => blob);
vi.mock("node:fs/promises", async (original) => {
  const fs = await original<typeof import("node:fs/promises")>();
  return { ...fs, writeFile: vi.fn(fs.writeFile) };
});
vi.mock("@/lib/db", () => ({}));
const filename = "239ff902-ed53-44a9-bad9-5d1b20d24c6c.png";
const mediaUrl = `/media/${filename}`;
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]);

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "test-only-upload-secret-with-enough-entropy");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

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
  it("uses persistent storage on Vercel and keeps same-origin media URLs", async () => {
    vi.stubEnv("VERCEL", "1");
    const result = await POST(await request(new File([png], "test.png", { type: "image/png" })));
    expect(result.status).toBe(201);
    const { url } = await result.json();
    expect(isContentImageUrl(url)).toBe(true);
    const name = url.slice("/media/".length);
    expect(blob.put).toHaveBeenCalledWith("teacher-images/" + name, expect.anything(), expect.objectContaining({ addRandomSuffix: false }));
    expect(writeFile).not.toHaveBeenCalled();
    blob.head.mockResolvedValueOnce({ size: png.length, url: "https://example.test/sample.png" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(png)));
    const image = await GET(new Request("https://example.test" + url), { params: Promise.resolve({ filename: name }) });
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(png);
  });
  it.each(["teacher", "admin"] as const)("serves a %s upload from local storage for offline use", async (role) => {
    const response = await POST(await request(new File([png], "private-name.png", { type: "image/png" }), role));
    expect(response.status).toBe(201);
    const { url } = await response.json();
    expect(url).toMatch(/^\/media\/[0-9a-f-]+\.png$/);
    const name = url.slice("/media/".length);
    try {
      expect(isContentImageUrl(url)).toBe(true);
      const image = await GET(new Request("http://localhost" + url), { params: Promise.resolve({ filename: name }) });
      expect(image.status).toBe(200);
      expect(image.headers.get("content-type")).toBe("image/png");
      expect(image.headers.get("cache-control")).toContain("immutable");
      expect(new Uint8Array(await image.arrayBuffer())).toEqual(png);
    } finally {
      await unlink("local-uploads/" + name);
    }
  });
  it("rejects anonymous and student uploads without touching storage", async () => {
    expect((await POST(new Request("https://example.test", { method: "POST" }))).status).toBe(401);
    expect((await POST(await request(undefined, "student"))).status).toBe(403);
    expect(writeFile).not.toHaveBeenCalled();
  });
  it("rejects missing, empty and oversized pictures", async () => {
    expect((await POST(await request())).status).toBe(400);
    expect((await POST(await request(new File([], "empty.png", { type: "image/png" })))).status).toBe(400);
    expect((await POST(await request(new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "big.png", { type: "image/png" })))).status).toBe(413);
    expect(writeFile).not.toHaveBeenCalled();
  });
  it("rejects SVG and files disguised as PNG", async () => {
    expect((await POST(await request(new File(["<svg/>"], "picture.svg", { type: "image/svg+xml" })))).status).toBe(415);
    expect((await POST(await request(new File(["<script/>"], "fake.png", { type: "image/png" })))).status).toBe(415);
    expect(writeFile).not.toHaveBeenCalled();
  });
  it("does not expose local storage errors", async () => {
    vi.mocked(writeFile).mockRejectedValueOnce(new Error("secret-provider-details"));
    const response = await POST(await request(new File([png], "test.png", { type: "image/png" })));
    expect(response.status).toBe(500);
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
  it("returns 404 for missing files and keeps bundled pictures available", async () => {
    const response = await GET(new Request("http://localhost" + mediaUrl), { params: Promise.resolve({ filename }) });
    expect(response.status).toBe(404);
    expect(isContentImageUrl("/gallery/cat.jpg")).toBe(true);
  });
  it.each([
    ["invalid signature", new Uint8Array([1, 2, 3])],
    ["oversized file", new Uint8Array(MAX_IMAGE_BYTES + 1)],
  ] as const)("refuses a stored picture with an %s", async (_reason, bytes) => {
    const name = `${randomUUID()}.png`;
    const path = "local-uploads/" + name;
    await mkdir("local-uploads", { recursive: true });
    if (bytes.length > MAX_IMAGE_BYTES) bytes.set(png);
    await writeFile(path, bytes, { flag: "wx" });
    try {
      const response = await GET(new Request("http://localhost/media/" + name), { params: Promise.resolve({ filename: name }) });
      expect(response.status).toBe(404);
    } finally {
      await unlink(path);
    }
  });
  it("rejects path traversal before contacting storage", async () => {
    const response = await GET(new Request("https://example.test/media/bad"), { params: Promise.resolve({ filename: "../secret" }) });
    expect(response.status).toBe(404);
  });
});
