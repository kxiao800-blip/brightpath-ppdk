/**
 * The valley, drawn paler, behind the child's activity pages.
 * It stays still, sits behind everything and uses low contrast on purpose,
 * so the cards remain the only thing asking for a child's attention.
 * Clouds need side margins, so they only show on wide screens.
 *
 * `quiet` is for answering questions: just two low, paler hills.
 */
export default function LibraryBackdrop({ quiet = false }: { quiet?: boolean }) {
  return (
    <div className="bp-backdrop" aria-hidden>
      {!quiet && (
        <>
          <Cloud className="left-[2%] top-[13%] hidden w-56 lg:block" />
          <Cloud className="right-[1%] top-[30%] hidden w-48 lg:block" />
          <Cloud className="left-[-3%] top-[52%] hidden w-44 lg:block" />
        </>
      )}
      <svg
        viewBox="0 0 1440 360"
        preserveAspectRatio={quiet ? "none" : "xMidYMax slice"}
        className={`absolute inset-x-0 bottom-0 w-full ${quiet ? "h-[30%]" : "h-[max(38%,25vw)]"}`}
      >
        {quiet ? (
          <>
            <path d="M0 150Q260 50 620 140T1440 90V360H0Z" fill="#dfeae4" />
            <path d="M0 260Q380 170 800 245T1440 215V360H0Z" fill="#d3e3da" />
          </>
        ) : (
          <>
            <path d="M0 150Q220 40 500 130T1010 110T1440 90V360H0Z" fill="#dbe9e3" />
            <g fill="#b9d2c4">
              <circle cx="92" cy="150" r="34" />
              <circle cx="140" cy="166" r="24" />
              <circle cx="1338" cy="136" r="36" />
              <circle cx="1288" cy="154" r="24" />
            </g>
            <path d="M0 230Q260 130 620 220T1440 170V360H0Z" fill="#cadfd3" />
            <path d="M0 300Q380 220 800 290T1440 260V360H0Z" fill="#bad4c5" />
          </>
        )}
      </svg>
    </div>
  );
}

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 200 90" className={`absolute ${className}`}>
      <path
        d="M42 82a26 26 0 0 1-3-52A40 40 0 0 1 113 21a31 31 0 0 1 46 25a18 18 0 0 1 1 36Z"
        fill="#fff"
        opacity=".8"
      />
    </svg>
  );
}
