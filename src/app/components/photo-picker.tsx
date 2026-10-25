"use client";

import { useState } from "react";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/image-upload";

/**
 * Profile-photo picker for staff (teacher own portrait, student photo).
 * Uploads go to the existing authenticated image endpoint; the stored value
 * is the returned same-origin /media URL, or null to fall back to the preset
 * emoji avatar.
 */
export default function PhotoPicker({
  token,
  value,
  onChange,
  onBusyChange,
  label = "Photo",
}: {
  token: string;
  value: string | null;
  onChange: (url: string | null) => void;
  onBusyChange?: (busy: boolean) => void;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (!Object.hasOwn(IMAGE_TYPES, file.type) || file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      setError("Choose a PNG, JPEG or WebP picture up to 3 MB.");
      return;
    }
    setBusy(true);
    onBusyChange?.(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/teacher/images", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: form,
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error ?? "Could not upload this photo.");
        return;
      }
      onChange(data.url);
    } catch {
      setError("Cannot reach the server. Please try again.");
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-3xl ring-4 ring-white shadow">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden>📷</span>
        )}
      </span>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-bold text-slate-700">{label}</span>
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`flex min-h-12 cursor-pointer items-center rounded-xl px-4 text-sm font-bold transition ${
              busy
                ? "cursor-wait bg-slate-200 text-slate-500"
                : "bg-sky-100 text-sky-800 hover:bg-sky-200"
            }`}
          >
            {busy ? "Uploading…" : value ? "Change photo" : "Upload photo"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              aria-label={`${label}: upload a picture`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void upload(file);
              }}
              className="sr-only"
            />
          </label>
          {value && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onChange(null)}
              className="min-h-12 rounded-xl bg-slate-200 px-4 text-sm font-bold text-slate-700 transition active:scale-95 disabled:opacity-40"
            >
              Remove
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500">PNG, JPEG or WebP up to 3 MB.</p>
        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
