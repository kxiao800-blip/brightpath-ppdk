import { readFile } from "node:fs/promises";
import { IMAGE_TYPES, matchesImageType, MAX_IMAGE_BYTES, MEDIA_FILENAME } from "@/lib/image-upload";

export const runtime = "nodejs";

/** Serve only our uploaded course pictures, under cacheable same-origin URLs. */
export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> },
): Promise<Response> {
  const { filename } = await context.params;
  if (!MEDIA_FILENAME.test(filename)) return new Response(null, { status: 404 });
  const type = Object.keys(IMAGE_TYPES).find((key) => filename.endsWith("." + IMAGE_TYPES[key]));
  const bytes = await readFile(`local-uploads/${filename}`).catch(() => null);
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
