/**
 * The app's own icon set: one line weight, rounded ends, no emoji, so an
 * icon looks the same on every tablet.
 */

const PATHS = {
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  speaker: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11",
  again: "M19 12a7 7 0 11-2.2-5.1M19 4v4.5h-4.5",
  lock: "M6.5 11h11v8.5h-11zM8.5 11V8.5a3.5 3.5 0 017 0V11",
  bulb: "M9.5 18h5M10 21h4M8.7 14.6a5.5 5.5 0 116.6 0c-.6.5-.8 1-.8 1.9h-5c0-.9-.2-1.4-.8-1.9z",
  cloudCheck: "M7.5 18.5a4 4 0 01-.4-8 5.3 5.3 0 0110.2 1 3.6 3.6 0 01-.3 7zM9.5 14l2 2 3.5-3.7",
  cloudWait: "M7.5 18.5a4 4 0 01-.4-8 5.3 5.3 0 0110.2 1 3.6 3.6 0 01-.3 7zM12 16.5v-4.7M10 13.6l2-2 2 2",
  cloudAlert: "M7.5 18.5a4 4 0 01-.4-8 5.3 5.3 0 0110.2 1 3.6 3.6 0 01-.3 7zM12 11.2v2.6M12 16.2v.1",
  tablet: "M6 3.5h12v17H6zM11 17.5h2",
  teacher: "M12 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM5 20c.4-3.8 3-6 7-6s6.6 2.2 7 6",
  overview: "M4 4.5h7v7H4zM13.5 4.5H20v4h-6.5zM13.5 11H20v8.5h-6.5zM4 14h7v5.5H4z",
  people:
    "M9 11a3 3 0 100-6 3 3 0 000 6zM3.5 19c.3-3.2 2.3-5 5.5-5s5.2 1.8 5.5 5M16 11.5a2.5 2.5 0 100-5M16.8 14.3c2.2.4 3.5 2 3.7 4.7",
  assign: "M5 5h14v14H5zM8.5 12l2.5 2.5 4.5-5",
  report: "M5 19.5V11M10 19.5V5M15 19.5v-6M20 19.5V8.5",
  content: "M4.5 5h15v14h-15zM4.5 16l4.5-4.5 4 4 2.5-2.5 4 4M15.5 9v.1",
  signOut: "M10 5H5.5v14H10M14 8l4 4-4 4M18 12H9.5",
  LITERACY: "M4 18l4-12 4 12M5.4 14h5.2M15 18V9.5M15 14a2.7 2.7 0 115.4 0 2.7 2.7 0 01-5.4 0z",
  NUMERACY: "M5 8l2.5-2v12M12 8.5a2.7 2.7 0 115 1.5c-.8 1.6-3 3.6-5 5.5V18h5.5",
  COGNITIVE: "M4.5 13h6.5v6.5H4.5zM17 19.5a3.3 3.3 0 100-6.6 3.3 3.3 0 000 6.6zM12 3.5l4 6.5H8z",
  COMMUNICATION: "M4.5 5.5h15v10H11l-4 3.5v-3.5H4.5zM8.5 10.5v.1M12 10.5v.1M15.5 10.5v.1",
  LIVING_SKILLS: "M4 11.5L12 5l8 6.5M6 10.5v9h12v-9M10 19.5v-5h4v5",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-6 w-6" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export function PlayIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden>
      <path
        d="M8 5.5v13l10.5-6.5z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const STAR = "M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z";

export function Star({ on = true, className = "h-6 w-6" }: { on?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden>
      <path
        d={STAR}
        fill={on ? "#ffc640" : "#ffffff"}
        stroke={on ? "#d3951a" : "#b4ccd0"}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Three stars, read out as one phrase. */
export function StarRow({ count, className = "h-6 w-6" }: { count: number; className?: string }) {
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((star) => (
        <Star key={star} on={star <= count} className={className} />
      ))}
    </span>
  );
}

/** A pointing hand for the demonstration hint. */
export function Hand({ className = "h-16 w-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path
        d="M19 7c2.2 0 3.6 1.6 3.6 3.7V21l9.7 2.2c3.6.8 5.4 3 5 6.6l-1 7.2c-.5 3.5-2.6 5.5-6.2 5.5h-5.6c-3 0-5.2-1.1-7-3.5l-6.6-8.9c-1.3-1.8-1.1-3.9.5-5.1 1.5-1.1 3.3-.8 4.5.6V10.7C15.9 8.6 17.1 7 19 7z"
        fill="#ffffff"
        stroke="#17323b"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
