import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { put } from "@vercel/blob";
import { authenticate, forbidden, staffRole, unauthorized } from "@/lib/rbac";
import { IMAGE_TYPES, matchesImageType, MAX_IMAGE_BYTES } from "@/lib/image-upload";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  const auth = await authenticate(req);
  if (!auth) return unauthorized();
  if (!staffRole(auth)) return forbidden();

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (process.env.VERCEL && !token) {
    return Response.json({ error: "Picture upload is not available yet. Choose a library picture." }, { status: 503 });
  }
  if (Number(req.headers.get("content-length")) > MAX_IMAGE_BYTES + 16 * 1024) {
    return Response.json({ error: "Pictures must be 3 MB or smaller." }, { status: 413 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return Response.json({ error: "Send one picture as a multipart form." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "Choose a picture to upload." }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return Response.json({ error: "Pictures must be 3 MB or smaller." }, { status: 413 });
  }
  const extension = IMAGE_TYPES[file.type];
  if (!extension) {
    return Response.json({ error: "Choose a PNG, JPEG or WebP picture." }, { status: 415 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesImageType(bytes, file.type)) {
    return Response.json({ error: "This file does not match its picture type." }, { status: 415 });
  }

  // Random immutable names avoid overwrites and keep original filenames private.
  const filename = `${randomUUID()}.${extension}`;
  try {
    if (!process.env.VERCEL) {
      await mkdir("local-uploads", { recursive: true });
      await writeFile(`local-uploads/${filename}`, bytes, { flag: "wx" });
      return Response.json({ url: `/media/${filename}` }, { status: 201 });
    }
    await put(`teacher-images/${filename}`, Buffer.from(bytes), {
      access: "public",
      token,
      contentType: file.type,
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    });
    // Same-origin URLs work with the existing offline course cache.
    return Response.json({ url: `/media/${filename}` }, { status: 201 });
  } catch {
    return Response.json({ error: "Could not upload the picture. Please try again." }, { status: 502 });
  }
}
