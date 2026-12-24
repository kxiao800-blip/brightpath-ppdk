/** A short path through the hills, shared by setup and the student's home. */
function Grove({ mirror = false }: { mirror?: boolean }) {
  return (
    <g transform={mirror ? "translate(1440 12) scale(-1 1)" : undefined}>
      <path d="M62 255C51 139 87 64 125 64s75 92 62 161c-12 62-106 78-125 30Z" fill="#57b69e" />
      <path d="M124 65c-57 28-55 180-12 208-60-7-59-61-50-112 8-56 35-97 62-96" fill="#3ea38f" />
      <path d="M125 322V149m-1 54-26-28m28 63 32-39" stroke="#287e73" strokeWidth="10" strokeLinecap="round" fill="none" />
      <path d="M183 254c-3-51 22-102 49-102s53 67 44 105c-12 49-91 43-93-3" fill="#96cf82" />
      <path d="M229 315V211m1 44 21-22" fill="none" stroke="#529d73" strokeWidth="8" strokeLinecap="round" />
      <path d="M-10 395V254c35-30 73-15 82 16 32-19 60 1 63 25 48-26 72 7 78 42Z" fill="#358e79" />
      <path d="M-12 422V312c31-17 66-15 84 15 53-13 80 7 91 30 28-24 67-14 82 11 35-19 85-6 95 54Z" fill="#54b68e" />
      <g fill="none" stroke="#a1e3a7" strokeWidth="7" strokeLinecap="round">
        <path d="M51 362q-5-16-14-19m20 19q0-18 8-24M181 387l-6-13m14 12 7-16M367 332l-4-12m11 11 5-10" />
      </g>
      {[[103, 341, 1], [260, 378, 0.8], [308, 360, 0.54], [458, 383, 0.66]].map(([x, y, scale], index) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
          <path d="M0 35Q-4 15 0 0" fill="none" stroke="#448f70" strokeWidth="4" />
          <g fill={index % 2 ? "#ffaf86" : "white"}>
            {[0, 72, 144, 216, 288].map((angle) => (
              <ellipse key={angle} rx="7" ry="10" cy="-10" transform={`rotate(${angle})`} />
            ))}
          </g>
          <circle r="7" fill="#ffca45" />
        </g>
      ))}
    </g>
  );
}

export default function Scenery() {
  return (
    <div className="bp-landscape pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <svg className="bp-sky" viewBox="0 0 1440 540" preserveAspectRatio="none">
        <g fill="white">
          <path className="bp-cloud" d="M80 196c-29 0-30-42 3-43 2-34 42-52 68-29 32-69 127-39 121 24 50-15 70 48 29 48Z" />
          <path className="bp-cloud" d="M1117 239c-26 0-29-38 3-39 2-25 29-39 50-28 15-69 117-61 119 5 28-8 48 5 51 26 29-5 36 36 5 36Z" />
          <path opacity=".65" d="M372 94c-23 0-24-29-1-28 7-39 61-46 72-6 25-9 44 34 15 34ZM-25 358v-49c32-38 76-18 89 9 44-12 67 40 31 40Z" />
        </g>
        <path d="M995 116q14-7 25 7 6-16 23-17m21 37q11-6 18 4 5-13 15-12M343 246q11-5 21 7 8-14 20-12" fill="none" stroke="#79b8c8" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <svg className="bp-hills" viewBox="0 0 1440 420" preserveAspectRatio="none">
        <path fill="#bde8d2" d="M0 117Q170 59 354 165T746 245Q937 259 1091 157T1440 93V420H0Z" />
        <path fill="#90d6b3" d="M0 163Q159 199 364 243T757 264Q904 236 1110 189T1440 184V420H0Z" />
        <path fill="#a8df97" d="M0 216Q278 185 536 242T950 264Q1270 216 1440 247V420H0Z" />
        <path fill="#7ace9e" d="M0 293Q211 237 515 312T940 309Q1227 248 1440 310V420H0Z" />
        <path fill="#ffdf96" d="M712 265c131 19 40 38-19 51-94 20-189 54-211 104h303c-126-49-64-66 16-95 78-28-17-57-89-60Z" />
        <path fill="#ffedbd" d="M712 265c150 21 50 39 1 52-109 29-157 55-178 103h194c-105-62 55-83 79-112 14-18-33-37-96-43Z" />
        <path fill="#62bc8e" d="M0 310Q296 270 500 420H0ZM1440 314Q1120 257 912 420H1440Z" />
        <Grove />
        <Grove mirror />
      </svg>
    </div>
  );
}

/** BrightPath's star rises from an open book on the welcome screen. */
export function StoryStar({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 245" className={className} aria-hidden>
      <ellipse cx="160" cy="229" rx="100" ry="9" fill="#3f889b" opacity=".13" />
      <g fill="#fdb332" className="bp-twinkle">
        <path d="M53 76q2 18 17 19-15 3-17 20-3-17-17-20 14-2 17-19M261 20q1 17 16 18-15 3-16 17-3-14-16-17 13-1 16-18" />
        <circle cx="86" cy="39" r="5" />
      </g>
      <path d="M267 96q3 16 16 18-13 2-16 18-3-16-16-18 13-2 16-18M63 122l2 8 7 3-7 2-2 8-3-8-7-2 7-3Z" fill="#38afa3" />
      <g className="bp-mascot">
        <path d="M141 26q17-32 37 0l20 32 38 8q35 6 11 33l-26 29 5 40q4 33-27 20l-39-18-38 18q-33 14-28-20l5-39-27-30q-24-27 12-34l38-7Z" fill="#f49a22" />
        <path d="M142 22q17-30 35 0l21 35 38 7q31 6 9 29l-29 31 5 37q5 30-23 16l-38-18-38 18q-29 14-23-16l6-37-29-31q-22-23 8-29l39-7Z" fill="#ffce47" />
        <path d="M84 79l39-7q9-1 13-9l17-30" stroke="#fff39f" fill="none" strokeLinecap="round" strokeWidth="8" />
        <g fill="#ff9280">
          <ellipse cx="116" cy="116" rx="12" ry="7" />
          <ellipse cx="204" cy="116" rx="12" ry="7" />
        </g>
        <g className="bp-eyes" fill="#17384c">
          <ellipse cx="131" cy="100" rx="7" ry="10" />
          <ellipse cx="189" cy="100" rx="7" ry="10" />
          <circle cx="133" cy="96" r="2.5" fill="white" />
          <circle cx="191" cy="96" r="2.5" fill="white" />
        </g>
        <path d="M148 113q12 16 24 0" stroke="#17384c" fill="none" strokeWidth="5.5" strokeLinecap="round" />
      </g>
      <path d="M32 172Q98 166 160 200Q220 166 289 172L275 219Q221 211 174 229Q160 237 146 229Q98 211 45 219Z" fill="#12697e" stroke="#12697e" strokeWidth="9" strokeLinejoin="round" />
      <path d="M32 166Q98 166 160 197Q221 163 289 166L275 210Q220 203 160 226Q99 203 45 210Z" fill="#27aaac" stroke="#27aaac" strokeWidth="8" strokeLinejoin="round" />
      <path d="M44 165Q110 159 160 190Q208 159 276 165L264 202Q218 199 160 222Q103 198 56 202Z" fill="#b9dfe9" />
      <path d="M47 152Q116 151 160 187Q209 151 273 152L263 194Q210 190 160 216Q111 190 57 194Z" fill="#fff" />
      <path d="M160 187Q209 151 273 152L263 194Q210 190 160 216Z" fill="#e9f6fa" />
      <path d="M75 171q34 0 65 18m40 0q31-18 65-18M75 182q36 0 65 16m40 0q29-16 65-16" fill="none" stroke="#c4dfe9" strokeWidth="4" strokeLinecap="round" />
      <path d="M214 183l17-4-8 34-7-7-10 10Z" fill="#fa8069" />
    </svg>
  );
}
