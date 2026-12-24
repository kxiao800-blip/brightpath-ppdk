import { useId } from "react";
import type { EngineSwatch } from "@/engines/types";

const MARKS: Record<EngineSwatch["pattern"], React.ReactNode> = {
  plain: null,
  dots: <circle cx="10" cy="10" r="4" fill="currentColor" stroke="none" />,
  stripes: <path d="M-5 15L15-5M5 25L25 5" />,
  rings: <circle cx="10" cy="10" r="5.5" />,
  checks: <path d="M0 0h10v10H0zM10 10h10v10H10z" fill="currentColor" stroke="none" />,
  waves: <path d="M0 10q5-7 10 0t10 0" />,
  zigzag: <path d="M0 14l5-8 5 8 5-8 5 8" />,
  stars: <path d="M10 3v14M3 10h14M5 5l10 10M15 5L5 15" />,
};

/** A splash of colour with its own pattern, so colour is never the only cue. */
export default function Swatch({
  swatch,
  className = "",
}: {
  swatch: EngineSwatch;
  className?: string;
}) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="3.5" color="rgba(255,255,255,0.5)">
            {MARKS[swatch.pattern]}
          </g>
        </pattern>
      </defs>
      {[swatch.hex, `url(#${id})`].map((fill) => (
        <path
          key={fill}
          d="M50 5c17-3 25 9 33 19s15 20 11 35-16 21-28 29-29 9-42 0S5 70 5 53s4-25 15-34S36 8 50 5z"
          fill={fill}
        />
      ))}
    </svg>
  );
}
