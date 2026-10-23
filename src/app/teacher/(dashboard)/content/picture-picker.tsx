"use client";

import { useId, useState } from "react";
import { GALLERY_CATEGORIES, GALLERY_IMAGES } from "@/lib/gallery";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/image-upload";

interface Props {
  label: string;
  value: string;
  token: string;
  onChange: (url: string) => void;
  onBusyChange: (busy: boolean) => void;
}

export default function PicturePicker({ label, value, token, onChange, onBusyChange }: Props) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uploaded = !GALLERY_IMAGES.some((image) => image.url === value);

  async function upload(file: File) {
    setError(null);
    if (!Object.hasOwn(IMAGE_TYPES, file.type) || file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      setError("Choose a PNG, JPEG or WebP picture up to 3 MB.");
      return;
    }
    setBusy(true);
    onBusyChange(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/teacher/images", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error ?? "Could not upload this picture.");
        return;
      }
      onChange(data.url);
    } catch {
      setError("Cannot reach the server. Please try again.");
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-slate-600">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={busy}
        className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-3 font-normal"
      >
        {uploaded && <option value={value}>Uploaded picture</option>}
        {GALLERY_CATEGORIES.map((category) => {
          const images = GALLERY_IMAGES.filter((image) => image.category === category.id);
          if (images.length === 0) return null;
          return (
            <optgroup key={category.id} label={category.label}>
              {images.map((image) => (
                <option key={image.url} value={image.url}>{image.label}</option>
              ))}
            </optgroup>
          );
        })}
      </select>
      <label className="mt-1 flex flex-col gap-1 font-normal">
        Upload a picture (PNG, JPEG or WebP, up to 3 MB)
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          aria-label={`Upload ${label.toLowerCase()}`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
          className="max-w-full text-xs"
        />
      </label>
      {busy && <p role="status">Uploading picture…</p>}
      {error && <p role="alert" className="text-rose-700">{error}</p>}
    </div>
  );
}
