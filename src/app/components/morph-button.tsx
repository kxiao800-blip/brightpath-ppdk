"use client";

import {
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

/**
 * Big friendly call-to-action with the signature BrightPath tap animation:
 * the capsule collapses into a circle, a ring pops around it and coloured
 * confetti flies outward before the action runs.
 *
 * It is deliberately reserved for primary actions (login, start, play, set
 * up) so the child never sees the same animation on every small control.
 * When the OS asks for reduced motion the CSS simply skips straight to the
 * action.
 */

type Variant = "primary" | "sun" | "mint" | "white" | "ghost";
type Size = "lg" | "md";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-xl shadow-indigo-900/25 hover:brightness-105",
  sun:
    "bg-gradient-to-br from-amber-300 to-amber-500 text-slate-900 shadow-xl shadow-amber-900/20 hover:brightness-105",
  mint:
    "bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-xl shadow-emerald-900/20 hover:brightness-105",
  white:
    "bg-white text-slate-800 shadow-xl shadow-sky-900/10 ring-1 ring-white hover:brightness-[1.02]",
  ghost:
    "bg-white/70 text-slate-700 ring-1 ring-white/80 shadow-sm hover:bg-white",
};

const CONFETTI_COLORS = [
  "#f59e0b",
  "#34d399",
  "#60a5fa",
  "#f472b6",
  "#a78bfa",
  "#facc15",
  "#fb7185",
  "#22d3ee",
];

const PARTICLES = Array.from({ length: 18 }, (_, index) => ({
  angle: index * 20,
  distance: 66 + (index % 3) * 14,
  color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  shape: index % 4,
  delay: 180 + (index % 5) * 22,
}));

export default function MorphButton({
  children,
  onClick,
  ariaLabel,
  disabled = false,
  variant = "primary",
  size = "lg",
  fullWidth = false,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
  disabled?: boolean;
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  className?: string;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [morphing, setMorphing] = useState(false);
  const [pillSize, setPillSize] = useState<CSSProperties>();

  function handleClick() {
    if (disabled || morphing) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      onClick?.();
      return;
    }
    const element = buttonRef.current;
    if (!element) {
      onClick?.();
      return;
    }
    setPillSize({
      "--bp-pill-w": `${element.offsetWidth}px`,
      "--bp-pill-h": `${element.offsetHeight}px`,
    } as CSSProperties);
    setMorphing(true);
    window.setTimeout(() => onClick?.(), 760);
    window.setTimeout(() => setMorphing(false), 1150);
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      disabled={disabled}
      style={morphing ? pillSize : undefined}
      className={`bp-morph relative inline-flex items-center justify-center rounded-full font-extrabold tracking-wide transition duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50 ${
        size === "lg" ? "min-h-16 px-8 text-lg" : "min-h-16 px-6 text-base"
      } ${fullWidth ? "w-full" : ""} ${VARIANT_CLASSES[variant]} ${
        morphing ? "is-morphing" : ""
      } ${className}`}
    >
      <span
        className={`bp-morph-content flex items-center justify-center gap-2 whitespace-nowrap ${
          morphing ? "bp-morph-content-hidden" : ""
        }`}
      >
        {children}
      </span>

      {morphing && (
        <span className="bp-morph-burst pointer-events-none absolute inset-0" aria-hidden>
          <span className="bp-morph-ring" />
          {PARTICLES.map((particle, index) => {
            const style = {
              backgroundColor: particle.shape === 3 ? "transparent" : particle.color,
              color: particle.color,
              "--bp-angle": `${particle.angle}deg`,
              "--bp-distance": `${particle.distance}px`,
              animationDelay: `${particle.delay}ms`,
            } as CSSProperties;
            return particle.shape === 3 ? (
              <span
                key={index}
                className="bp-morph-star absolute left-1/2 top-1/2 text-sm"
                style={style}
              >
                ✦
              </span>
            ) : (
              <span
                key={index}
                className={`bp-morph-dot absolute left-1/2 top-1/2 block h-2.5 w-2.5 ${
                  particle.shape === 1 ? "rotate-45 rounded-[2px]" : "rounded-full"
                }`}
                style={style}
              />
            );
          })}
        </span>
      )}
    </button>
  );
}
