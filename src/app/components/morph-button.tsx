import type { ReactNode } from "react";

const VARIANTS = {
  primary: "bg-lake text-white [--edge:var(--color-lake-deep)]",
  sun: "bg-sun text-ink [--edge:var(--color-sun-deep)]",
} as const;

/** Touch feedback runs in CSS so navigation never waits for an animation. */
export default function MorphButton({
  children,
  onClick,
  ariaLabel,
  disabled = false,
  variant = "primary",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
  disabled?: boolean;
  variant?: keyof typeof VARIANTS;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
      className={`bp-morph bp-press inline-flex min-h-18 max-w-full items-center justify-center gap-3 rounded-full px-7 text-xl font-semibold ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
