/**
 * BrightPath mark for PPDK USM: one line in which the page of an open book
 * lifts, becomes a path round the letters and ends at a star. Original
 * artwork, not the official university crest. Purple is used only here,
 * because it is the university's colour. The letters are outlines, so they
 * look the same with or without the font.
 *
 * public/icons holds the same drawing for browser tabs and tablet home screens.
 */

const PATH_TO_STAR =
  "M33.33 52.13L34.16 50.87L35.03 49.89L35.98 49.09L37.01 48.41L38.13 47.85L39.33 47.36L40.61 46.94L41.94 46.55L43.32 46.17L44.73 45.78L46.15 45.32L47.57 44.78L48.97 44.07L50.3 43.17L51.53 42.05L52.61 40.7L53.5 39.1L54.17 37.27L54.61 35.18L54.82 32.86L54.84 31.92L54.82 31.01L54.76 30.11L54.67 29.21L54.55 28.31L54.39 27.42L54.2 26.54L53.97 25.67L53.71 24.81L53.41 23.96L53.08 23.12L52.72 22.3L52.33 21.5L51.91 20.71L51.46 19.94L50.98 19.19L50.47 18.46L49.94 17.75L49.37 17.06L48.79 16.4L48.17 15.76L47.54 15.15L46.88 14.56L46.2 14L45.5 13.47L44.78 12.96L44.04 12.49L43.28 12.05L42.51 11.63L41.73 11.25L40.93 10.9L40.12 10.58L39.3 10.29L38.47 10.03L37.64 9.81L37.27 11.06L38.04 11.33L38.8 11.64L39.54 11.97L40.27 12.32L40.98 12.71L41.67 13.12L42.35 13.56L43.01 14.02L43.65 14.51L44.27 15.02L44.87 15.56L45.44 16.11L46 16.69L46.52 17.29L47.03 17.9L47.51 18.54L47.96 19.19L48.39 19.86L48.79 20.54L49.17 21.23L49.51 21.94L49.83 22.66L50.12 23.4L50.38 24.14L50.61 24.89L50.81 25.64L50.98 26.4L51.12 27.17L51.23 27.94L51.32 28.72L51.37 29.49L51.39 30.27L51.38 31.04L51.34 31.81L51.28 32.56L50.97 34.53L50.52 36.12L49.96 37.38L49.32 38.38L48.61 39.17L47.8 39.81L46.89 40.36L45.87 40.83L44.74 41.26L43.51 41.65L42.18 42.03L40.79 42.41L39.34 42.83L37.86 43.32L36.36 43.93L34.87 44.69L33.41 45.64L32.03 46.81L30.76 48.24L29.67 49.87Z";
const LETTERS =
  "M18.94 36.69Q17.63 36.69 16.61 36.16Q15.59 35.62 15.01 34.69Q14.43 33.76 14.43 32.56V26.09H17.08V32.43Q17.08 32.99 17.33 33.43Q17.58 33.87 18 34.12Q18.42 34.38 18.94 34.38Q19.49 34.38 19.93 34.12Q20.36 33.87 20.62 33.43Q20.88 32.99 20.88 32.43V26.09H23.45V32.56Q23.45 33.76 22.87 34.69Q22.29 35.62 21.27 36.16Q20.25 36.69 18.94 36.69ZM29.72 36.75Q28.66 36.75 27.82 36.5Q26.98 36.25 26.33 35.78Q25.68 35.31 25.17 34.65L26.76 32.86Q27.5 33.86 28.26 34.2Q29.03 34.54 29.83 34.54Q30.22 34.54 30.53 34.44Q30.85 34.34 31.02 34.15Q31.2 33.96 31.2 33.67Q31.2 33.45 31.09 33.28Q30.97 33.1 30.77 32.97Q30.57 32.84 30.31 32.73Q30.04 32.63 29.75 32.55Q29.46 32.48 29.16 32.41Q28.29 32.22 27.64 31.93Q27 31.64 26.56 31.23Q26.13 30.81 25.92 30.28Q25.71 29.75 25.71 29.09Q25.71 28.37 26.03 27.78Q26.36 27.18 26.91 26.75Q27.47 26.32 28.19 26.09Q28.91 25.86 29.7 25.86Q30.75 25.86 31.5 26.07Q32.25 26.29 32.78 26.69Q33.31 27.1 33.69 27.66L32.08 29.22Q31.76 28.84 31.39 28.59Q31.03 28.33 30.62 28.21Q30.21 28.08 29.79 28.08Q29.35 28.08 29.04 28.18Q28.73 28.28 28.55 28.47Q28.37 28.66 28.37 28.95Q28.37 29.19 28.53 29.37Q28.68 29.54 28.94 29.68Q29.19 29.81 29.51 29.9Q29.84 29.99 30.17 30.06Q30.99 30.22 31.66 30.48Q32.34 30.75 32.83 31.14Q33.32 31.53 33.58 32.08Q33.84 32.62 33.84 33.33Q33.84 34.43 33.31 35.19Q32.77 35.95 31.84 36.35Q30.91 36.75 29.72 36.75ZM35.93 36.6V26.1H38.27L42.1 32.33L40.39 32.31L44.26 26.1H46.51V36.6H43.96V33.42Q43.96 32.07 44.02 30.99Q44.09 29.91 44.26 28.85L44.56 29.65L41.69 34.09H40.7L37.89 29.67L38.19 28.85Q38.35 29.85 38.42 30.91Q38.49 31.97 38.49 33.42V36.6Z";

/** `onWhite` gives the tile a pale tint, so its edge still shows on white panels. */
export function USMMark({
  className = "h-11 w-11",
  onWhite = false,
}: {
  className?: string;
  onWhite?: boolean;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="BrightPath, PPDK USM">
      <defs>
        <linearGradient id="bp-path" gradientUnits="userSpaceOnUse" x1="30" y1="52" x2="44" y2="12">
          <stop offset=".35" stopColor="#0f6b80" />
          <stop offset="1" stopColor="#7fb192" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="18" fill={onWhite ? "#edf4f1" : "#fbfdfa"} />
      <path
        d="M10.8 45.6C18 41.5 26.5 42.5 31.5 51"
        fill="none"
        stroke="#0f6b80"
        strokeWidth="4.3"
        strokeLinecap="round"
      />
      <circle cx="31.5" cy="51" r="2.15" fill="#0f6b80" />
      <path d={PATH_TO_STAR} fill="url(#bp-path)" />
      <path
        d="M15.5 52.6C21.5 50.4 27.5 51.5 31.5 56.8C35.5 51.5 41.5 50.4 47.5 52.6"
        fill="none"
        stroke="#7fb192"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon
        points="30.60,5.90 32.45,9.65 36.59,10.25 33.60,13.17 34.30,17.30 30.60,15.35 26.90,17.30 27.60,13.17 24.61,10.25 28.75,9.65"
        fill="#f3c766"
        stroke="#f3c766"
        strokeWidth="1.26"
        strokeLinejoin="round"
      />
      <path d={LETTERS} fill="var(--color-usm)" />
    </svg>
  );
}

export function USMBrand({
  className = "",
  onWhite = false,
}: {
  className?: string;
  onWhite?: boolean;
}) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <USMMark className="h-12 w-12 shrink-0" onWhite={onWhite} />
      <div className="leading-tight">
        <p className="text-xl font-bold tracking-tight text-ink">BrightPath</p>
        <p className="text-sm font-medium text-usm">PPDK USM</p>
      </div>
    </div>
  );
}
