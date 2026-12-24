"use client";

import { useState } from "react";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/image-upload";
import { Icon } from "./icons";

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
      <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-lake-wash text-lake">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-full w-full object-cover" />
        ) : (
          <Icon name="content" className="h-9 w-9" />
        )}
      </span>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-semibold">{label}</span>
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`bp-btn focus-within:outline-4 focus-within:outline-sun-deep ${busy ? "cursor-wait opacity-50" : "cursor-pointer"}`}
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
              className="bp-btn bp-btn-quiet"
            >
              Remove
            </button>
          )}
        </div>
        <p className="text-sm text-soft">PNG, JPEG or WebP up to 3 MB.</p>
        {error && (
          <p role="alert" className="text-sm font-medium text-clay">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
