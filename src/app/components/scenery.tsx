/** Stepping stones from the front of the valley to the hills, front one first. */
const STONES = [
  [296, 286, 66, 19],
  [392, 246, 50, 14.5],
  [338, 212, 39, 11],
  [262, 187, 30, 8.5],
  [312, 164, 23, 6.5],
  [366, 147, 17, 5],
  [338, 133, 12, 3.6],
] as const;

/** One round tree. Two quiet greens, no detail that asks to be looked at. */
function Tree({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 220 260" className={`bp-tree ${className}`}>
      <path d="M150 250v-88" stroke="var(--color-tree-deep)" strokeWidth="9" strokeLinecap="round" />
      <ellipse cx="150" cy="128" rx="46" ry="56" fill="var(--color-tree)" />
      <path d="M78 252V128" stroke="var(--color-tree-deep)" strokeWidth="12" strokeLinecap="round" />
      <ellipse cx="78" cy="84" rx="62" ry="76" fill="var(--color-tree-deep)" />
    </svg>
  );
}

/**
 * The whole valley: welcome, setup, home and the finished screen. Everything
 * in it holds still. LibraryBackdrop draws the paler version for pages where
 * a child has to choose or answer.
 */
export default function Scenery() {
  return (
    <div className="bp-landscape pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <svg className="bp-hills" viewBox="0 0 1440 420" preserveAspectRatio="none">
        <path fill="var(--color-hill-far)" d="M0 96Q220 10 470 96T930 92T1440 60V420H0Z" />
        <path fill="var(--color-hill-mid)" d="M0 190Q300 96 640 184T1440 150V420H0Z" />
        <path fill="var(--color-hill-near)" d="M0 268Q360 196 760 262T1440 236V420H0Z" />
      </svg>
      <Tree className="left-[3%]" />
      <Tree className="right-[3%] -scale-x-100" />
      <svg className="bp-stones" viewBox="0 0 640 310">
        {STONES.map(([x, y, rx, ry]) => (
          <g key={y}>
            <ellipse cx={x} cy={y + ry * 0.36} rx={rx} ry={ry} fill="#c9bd9b" />
            <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#f1ead6" />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** BrightPath's star rises from an open book on the welcome screen. */
export function StoryStar({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 245" className={className} aria-hidden>
      <ellipse cx="160" cy="229" rx="100" ry="9" fill="#3f889b" opacity=".13" />
      <g fill="var(--color-sun)">
        <path d="M53 76q2 18 17 19-15 3-17 20-3-17-17-20 14-2 17-19M261 20q1 17 16 18-15 3-16 17-3-14-16-17 13-1 16-18" />
        <circle cx="86" cy="39" r="5" />
      </g>
      <path d="M267 96q3 16 16 18-13 2-16 18-3-16-16-18 13-2 16-18M63 122l2 8 7 3-7 2-2 8-3-8-7-2 7-3Z" fill="#7fa892" />
      <g>
        <path d="M141 26q17-32 37 0l20 32 38 8q35 6 11 33l-26 29 5 40q4 33-27 20l-39-18-38 18q-33 14-28-20l5-39-27-30q-24-27 12-34l38-7Z" fill="#d79a3c" />
        <path d="M142 22q17-30 35 0l21 35 38 7q31 6 9 29l-29 31 5 37q5 30-23 16l-38-18-38 18q-29 14-23-16l6-37-29-31q-22-23 8-29l39-7Z" fill="#f3c766" />
        <path d="M84 79l39-7q9-1 13-9l17-30" stroke="#fae7b0" fill="none" strokeLinecap="round" strokeWidth="8" />
        <g fill="#e7a184">
          <ellipse cx="116" cy="116" rx="12" ry="7" />
          <ellipse cx="204" cy="116" rx="12" ry="7" />
        </g>
        <g fill="#1f3a44">
          <ellipse cx="131" cy="100" rx="7" ry="10" />
          <ellipse cx="189" cy="100" rx="7" ry="10" />
          <circle cx="133" cy="96" r="2.5" fill="white" />
          <circle cx="191" cy="96" r="2.5" fill="white" />
        </g>
        <path d="M148 113q12 16 24 0" stroke="#1f3a44" fill="none" strokeWidth="5.5" strokeLinecap="round" />
      </g>
      <path d="M32 172Q98 166 160 200Q220 166 289 172L275 219Q221 211 174 229Q160 237 146 229Q98 211 45 219Z" fill="#0f6b80" stroke="#0f6b80" strokeWidth="9" strokeLinejoin="round" />
      <path d="M32 166Q98 166 160 197Q221 163 289 166L275 210Q220 203 160 226Q99 203 45 210Z" fill="#3f8b94" stroke="#3f8b94" strokeWidth="8" strokeLinejoin="round" />
      <path d="M44 165Q110 159 160 190Q208 159 276 165L264 202Q218 199 160 222Q103 198 56 202Z" fill="#b9dfe9" />
      <path d="M47 152Q116 151 160 187Q209 151 273 152L263 194Q210 190 160 216Q111 190 57 194Z" fill="#fff" />
      <path d="M160 187Q209 151 273 152L263 194Q210 190 160 216Z" fill="#e9f6fa" />
      <path d="M75 171q34 0 65 18m40 0q31-18 65-18M75 182q36 0 65 16m40 0q29-16 65-16" fill="none" stroke="#c4dfe9" strokeWidth="4" strokeLinecap="round" />
      <path d="M214 183l17-4-8 34-7-7-10 10Z" fill="#c97a63" />
    </svg>
  );
}
