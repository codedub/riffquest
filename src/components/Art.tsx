/** Original avatar badges and guitar artwork (SVG). No third-party IP. */
import { AVATARS, FINISHES } from "@/lib/game/progression";

const GLYPHS: Record<string, React.ReactNode> = {
  bolt: <path d="M13.5 2 4 14h7l-1.5 8L19 10h-7z" />,
  flame: <path d="M12 2c1.2 3.8 5.5 6 5.5 11.2a5.5 5.5 0 0 1-11 0c0-3 1.8-4.6 2.3-7 1.8 1.2 2.9 3 3 5 1.1-2.4 1.2-5.6.2-9.2z" />,
  pick: <path d="M12 21.5C8.7 18.2 4 12.6 4 8.2 4 5 7 3 12 3s8 2 8 5.2c0 4.4-4.7 10-8 13.3z" />,
  headphones: (
    <>
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" strokeWidth="2.6" stroke="currentColor" />
      <rect x="2.5" y="13" width="5" height="8" rx="2" />
      <rect x="16.5" y="13" width="5" height="8" rx="2" />
    </>
  ),
  rocket: <path d="M12 2c4 3 5.4 8 4.4 13H7.6C6.6 10 8 5 12 2zM7.6 15l-3 4.5h4.2M16.4 15l3 4.5h-4.2M10 19.5h4L12 23z" />,
  controller: (
    <path d="M7 8h10a5 5 0 0 1 5 5v1.5a3 3 0 0 1-5.3 1.9L15 14.5H9l-1.7 1.9A3 3 0 0 1 2 14.5V13a5 5 0 0 1 5-5zm0 2.5v1.3H5.7v1.4H7v1.3h1.4v-1.3h1.3v-1.4H8.4v-1.3zm9.3.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8zm-1.8 1.8a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z" />
  ),
  crown: <path d="M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19 19H5zM5.5 20.5h13v1.5h-13z" />,
  skull: (
    <path d="M12 3a8 8 0 0 0-8 8c0 2.8 1.6 4.8 3 5.8V20h2.5v-2h1.5v2h2v-2h1.5v2H17v-3.2c1.4-1 3-3 3-5.8a8 8 0 0 0-8-8zM8.7 10a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zm6.6 0a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z" fillRule="evenodd" />
  ),
};

export function Avatar({ id, size = 56, locked = false }: { id: string; size?: number; locked?: boolean }) {
  const a = AVATARS.find((x) => x.id === id) ?? AVATARS[0];
  return (
    <span
      className="relative inline-grid shrink-0 place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 25%, #22305C, #0A1024 70%)`,
        boxShadow: locked ? "inset 0 0 0 2px #30364A" : `inset 0 0 0 3px ${a.colour}, 0 0 22px -6px ${a.colour}`,
        color: locked ? "#30364A" : a.colour,
      }}
      aria-hidden="true"
    >
      <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="currentColor">
        {GLYPHS[a.id]}
      </svg>
    </span>
  );
}

export function GuitarArt({ type, finish, width = 120, className = "", x, y }: { type: "acoustic" | "electric"; finish: string; width?: number; className?: string; x?: number; y?: number }) {
  const f = FINISHES.find((x) => x.id === finish) ?? FINISHES[0];
  const gid = `g-${type}-${f.id}`;
  return (
    <svg x={x} y={y} width={width} height={width * 1.75} viewBox="0 0 120 210" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={gid} cx="50%" cy="62%" r="60%">
          <stop offset="0" stopColor={f.body[0]} />
          <stop offset="1" stopColor={f.body[1]} />
        </radialGradient>
      </defs>
      {/* neck and headstock */}
      <rect x="54" y="18" width="12" height="80" rx="2" fill="#2A1D14" />
      {[30, 40, 50, 60, 70, 80].map((y) => (
        <line key={y} x1="54" x2="66" y1={y} y2={y} stroke="#9AA3C2" strokeWidth="0.8" />
      ))}
      <path d="M51 4h18l-2 16H53z" fill={f.accent} />
      {[7, 12, 17].map((y) => (
        <g key={y}>
          <circle cx="48" cy={y} r="2.2" fill="#C3CADF" />
          <circle cx="72" cy={y} r="2.2" fill="#C3CADF" />
        </g>
      ))}
      {type === "acoustic" ? (
        <g>
          <path
            d="M60 82c-14 0-30 6-30 22 0 9 6 13 6 18 0 5-12 12-12 30 0 24 18 38 36 38s36-14 36-38c0-18-12-25-12-30 0-5 6-9 6-18 0-16-16-22-30-22z"
            fill={`url(#${gid})`}
            stroke={f.accent}
            strokeWidth="2"
          />
          <circle cx="60" cy="122" r="11" fill="#0B0705" stroke={f.accent} strokeWidth="2.5" />
          <rect x="46" y="160" width="28" height="6" rx="2" fill={f.accent} />
        </g>
      ) : (
        <g>
          <path
            d="M44 96c-4-10-4-22 2-24 5-2 7 8 10 14h8c3-6 5-16 10-14 7 3 6 16 1 26 8 10 14 22 12 40-3 26-18 50-27 50s-24-24-27-50c-2-18 3-31 11-42z"
            fill={`url(#${gid})`}
            stroke={f.accent}
            strokeWidth="2"
          />
          <rect x="49" y="120" width="22" height="7" rx="2" fill="#0B0705" />
          <rect x="49" y="142" width="22" height="7" rx="2" fill="#0B0705" />
          <rect x="47" y="164" width="26" height="5" rx="2" fill="#C3CADF" />
          <circle cx="80" cy="170" r="3.5" fill={f.accent} />
          <circle cx="78" cy="181" r="3.5" fill={f.accent} />
        </g>
      )}
      {/* strings */}
      {[56.5, 58.3, 60, 61.7, 63.5].map((x) => (
        <line key={x} x1={x} x2={x} y1="20" y2={type === "acoustic" ? 163 : 166} stroke="#E8ECF8" strokeWidth="0.5" opacity="0.8" />
      ))}
    </svg>
  );
}
