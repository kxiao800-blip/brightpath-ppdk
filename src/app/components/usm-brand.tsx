/**
 * USM brand lockup for BrightPath PPDK.
 *
 * The emblem is an original, simplified university badge (not the official
 * crest artwork): a rounded blue tile, a gold graduation-cap stroke and the
 * USM monogram. It is intentionally small and quiet so it never competes with
 * the child-facing pictures, but it appears on the login screen, the student
 * footer and the teacher shell as the project's institutional home.
 */

type Tone = "light" | "dark";

export function USMMark({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Universiti Sains Malaysia"
    >
      <defs>
        <linearGradient id="bp-usm-blue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="18" fill="url(#bp-usm-blue)" />
      <path
        d="M14 43c5-9 11-17 18-24 7 7 13 15 18 24"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="17" r="3.2" fill="#fbbf24" />
      <path d="M17 48h30" stroke="#ffffff" strokeOpacity="0.75" strokeWidth="3" strokeLinecap="round" />
      <text
        x="32"
        y="39"
        textAnchor="middle"
        fontFamily="'Trebuchet MS', Arial, sans-serif"
        fontSize="15"
        fontWeight="800"
        letterSpacing="1.2"
        fill="#ffffff"
      >
        USM
      </text>
    </svg>
  );
}

export function USMBrand({
  tone = "dark",
  compact = false,
  className = "",
}: {
  tone?: Tone;
  compact?: boolean;
  className?: string;
}) {
  const title = tone === "light" ? "text-white" : "text-slate-900";
  const subtitle = tone === "light" ? "text-sky-100/80" : "text-slate-500";
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <USMMark className={compact ? "h-9 w-9" : "h-11 w-11"} />
      <div className="leading-tight">
        {!compact && (
          <p className={`text-[10px] font-bold uppercase tracking-[0.18em] ${subtitle}`}>
            Universiti Sains Malaysia
          </p>
        )}
        <p className={`text-base font-extrabold tracking-tight ${title}`}>
          BrightPath <span className="font-semibold opacity-70">· PPDK</span>
        </p>
      </div>
    </div>
  );
}

/** Small institutional credit for page footers. */
export function USMFooter({ className = "" }: { className?: string }) {
  return (
    <footer
      className={`flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-500 ${className}`}
    >
      <USMMark className="h-6 w-6" />
      <span>A learning project with Universiti Sains Malaysia · PPDK USM</span>
    </footer>
  );
}
