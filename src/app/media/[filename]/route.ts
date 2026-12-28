import { readFile } from "node:fs/promises";
import { head } from "@vercel/blob";
import { IMAGE_TYPES, matchesImageType, MAX_IMAGE_BYTES, MEDIA_FILENAME } from "@/lib/image-upload";

export const runtime = "nodejs";

async function readImage(filename: string) {
  if (process.env.VERCEL !== "1") return readFile(`local-uploads/${filename}`);
  const blob = await head(`teacher-images/${filename}`);
  if (blob.size > MAX_IMAGE_BYTES) return null;
  const response = await fetch(blob.url);
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
}

/** Serve only our uploaded course pictures, under cacheable same-origin URLs. */
export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> },
): Promise<Response> {
  const { filename } = await context.params;
  if (!MEDIA_FILENAME.test(filename)) return new Response(null, { status: 404 });
  const type = Object.keys(IMAGE_TYPES).find((key) => filename.endsWith("." + IMAGE_TYPES[key]));
  const bytes = await readImage(filename).catch(() => null);
  if (!type || !bytes || bytes.length > MAX_IMAGE_BYTES || !matchesImageType(bytes, type)) {
    return new Response(null, { status: 404 });
  }
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
