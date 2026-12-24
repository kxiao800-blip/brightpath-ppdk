/**
 * USM brand lockup for BrightPath PPDK.
 *
 * The emblem is an original, simplified university badge (not the official
 * crest artwork): a rounded blue tile, a gold graduation-cap stroke and the
 * USM monogram. It is intentionally small and quiet so it never competes with
 * the child-facing pictures, but it appears on the login screen, the student
 * footer and the teacher shell as the project's institutional home.
 */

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
          <stop offset="0%" stopColor="#0a4d5d" />
          <stop offset="100%" stopColor="#0f6b80" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="18" fill="url(#bp-usm-blue)" />
      <path
        d="M14 43c5-9 11-17 18-24 7 7 13 15 18 24"
        fill="none"
        stroke="#ffc640"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="17" r="3.2" fill="#ffc640" />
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

export function USMBrand({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <USMMark className="h-12 w-12 shrink-0" />
      <div className="leading-tight">
        <p className="text-xl font-extrabold tracking-tight text-ink">BrightPath</p>
        <p className="text-sm font-medium text-lake">PPDK USM</p>
      </div>
    </div>
  );
}
