/**
 * RiffQuest mark: a plectrum carrying a riff line that climbs to a quest marker.
 * Original artwork. Drawn in SVG so it stays sharp at any size.
 */
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 1.12} viewBox="0 0 64 72" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="rq-pick" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#C3A0FF" />
          <stop offset="0.55" stopColor="#9D5CFF" />
          <stop offset="1" stopColor="#3DFF9A" />
        </linearGradient>
      </defs>
      <path
        d="M32 69C23 61 4 39 4 23 4 9 16 3 32 3s28 6 28 20c0 16-19 38-28 46Z"
        fill="#0F1733"
        stroke="url(#rq-pick)"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M14 37 L21 29 L27 39 L35 20 L41 32 L48 24"
        fill="none"
        stroke="#3DFF9A"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="49" cy="23" r="5" fill="#FF8A2A" />
    </svg>
  );
}

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="display text-[1.65rem] italic text-bone" style={{ fontStretch: "72%" }}>
        RiffQuest
      </span>
    </span>
  );
}
