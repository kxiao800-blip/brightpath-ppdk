"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import AvatarPhoto from "./avatar-photo";
import { Icon } from "./icons";

/** Round back button: same place, same shape, on every child page. */
export function BackButton({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    router.prefetch(href);
  }, [href, router]);
  return (
    <button
      type="button"
      onClick={() => router.push(href)}
      aria-label="Back"
      className="bp-press flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-lake"
    >
      <Icon name="back" className="h-8 w-8" />
    </button>
  );
}

/** Child-facing header: one way back, the page name and the child's picture. */
export default function StudentHeader({
  title,
  avatar,
  photoUrl,
  backHref = "/home",
}: {
  title: string;
  avatar: string;
  photoUrl?: string | null;
  backHref?: string;
}) {
  return (
    <header className="bp-student-heading flex items-center gap-4">
      <BackButton href={backHref} />
      <h1 className="min-w-0 flex-1 text-2xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sun-wash text-4xl">
        <AvatarPhoto avatar={avatar} photoUrl={photoUrl} />
      </span>
    </header>
  );
}

export function OfflineNotice({ children }: { children: ReactNode }) {
  return (
    <p className="bp-rise flex items-center justify-center gap-3 rounded-2xl bg-sun-wash px-5 py-3 text-base font-medium">
      <Icon name="cloudWait" className="h-6 w-6" />
      {children}
    </p>
  );
}

export function PageLoading({ label = "Getting ready…" }: { label?: string }) {
  return (
    <main className="bp-page flex items-center justify-center" role="status">
      <p className="bp-loading text-2xl font-semibold text-soft">{label}</p>
    </main>
  );
}
