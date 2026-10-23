import { BlobNotFoundError, head } from "@vercel/blob";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MEDIA_FILENAME } from "@/lib/image-upload";

export const runtime = "nodejs";

/** Serve only our uploaded course pictures, under cacheable same-origin URLs. */
export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> },
): Promise<Response> {
  const { filename } = await context.params;
  if (!MEDIA_FILENAME.test(filename)) return new Response(null, { status: 404 });
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return new Response(null, { status: 503 });

  try {
    const blob = await head(`teacher-images/${filename}`, { token });
    if (!Object.hasOwn(IMAGE_TYPES, blob.contentType) || blob.size > MAX_IMAGE_BYTES) {
      return new Response(null, { status: 404 });
    }
    const picture = await fetch(blob.url, { cache: "force-cache" });
    if (!picture.ok) return new Response(null, { status: 502 });
    return new Response(picture.body, {
      headers: {
        "Content-Type": blob.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return new Response(null, { status: error instanceof BlobNotFoundError ? 404 : 502 });
  }
}
