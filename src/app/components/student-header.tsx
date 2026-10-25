"use client";

import { useRouter } from "next/navigation";
import AvatarPhoto from "./avatar-photo";

/**
 * Shared child-facing header: one obvious way back, the child's own avatar
 * and a short title. It stays visible while scrolling so a learner never
 * feels lost, and the back target is a full 64px.
 */
export default function StudentHeader({
  title,
  subtitle,
  avatar,
  photoUrl,
  backHref = "/home",
  trailing,
}: {
  title: string;
  subtitle?: string;
  avatar?: string;
  photoUrl?: string | null;
  backHref?: string;
  trailing?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <header className="-mx-4 mb-2 sticky top-0 z-20 border-b border-white/70 bg-white/75 px-4 py-3 backdrop-blur-xl md:-mx-8 md:px-8">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3">
        <button
          type="button"
          onClick={() => router.push(backHref)}
          aria-label="Back"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-3xl text-slate-700 shadow-md shadow-sky-900/10 transition hover:-translate-x-0.5 active:scale-95"
        >
          <span aria-hidden>←</span>
        </button>
        <div className="flex min-w-0 items-center gap-3">
          {avatar && (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-amber-50 text-3xl ring-2 ring-amber-200">
              <AvatarPhoto avatar={avatar} photoUrl={photoUrl} emojiClassName="text-3xl" />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-2xl font-extrabold tracking-tight text-slate-800">
              {title}
            </p>
            {subtitle && (
              <p className="truncate text-sm font-semibold text-slate-500">{subtitle}</p>
            )}
          </div>
        </div>
        {trailing && <div className="ml-auto shrink-0">{trailing}</div>}
      </div>
    </header>
  );
}

export function OfflineNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="bp-banner flex items-center justify-center gap-2 rounded-full bg-amber-100 px-5 py-2 text-base font-bold text-amber-800">
      <span aria-hidden>📴</span>
      {children}
    </p>
  );
}
