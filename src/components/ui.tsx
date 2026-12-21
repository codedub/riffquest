"use client";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "go" | "secondary" | "ghost" | "warn";
type Size = "md" | "lg" | "xl";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-volt text-white shadow-glow hover:bg-[#A96CFF] active:bg-volt-deep",
  go: "bg-neon text-stage-950 shadow-glow-neon hover:bg-[#5BFFAD] active:bg-neon-dim",
  secondary: "bg-amp-700 text-bone border border-white/10 hover:bg-amp-600",
  ghost: "bg-transparent text-steel hover:text-bone hover:bg-white/5",
  warn: "bg-blaze text-stage-950 shadow-glow-blaze hover:bg-blaze-light",
};
const SIZES: Record<Size, string> = {
  md: "h-11 px-4 text-[0.95rem] rounded-xl gap-2",
  lg: "h-14 px-6 text-lg rounded-2xl gap-2.5",
  xl: "h-[4.5rem] px-8 text-2xl rounded-2xl gap-3",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return `inline-flex select-none items-center justify-center font-semibold transition-[background-color,transform,box-shadow] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 focus-ring ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...rest} />;
}

export function LinkButton({
  href,
  variant = "secondary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

/**
 * The main action for a screen, pinned to the bottom edge so it is always
 * visible without scrolling. Leaves room for itself at the end of the page.
 */
export function ActionBar({ children, width = "max-w-3xl" }: { children: ReactNode; width?: string }) {
  return (
    <>
      <div aria-hidden="true" className="h-28 shrink-0" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-stage-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <div className={`mx-auto flex w-full items-center gap-3 px-4 py-3 sm:px-6 ${width}`}>{children}</div>
      </div>
    </>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = "md",
}: {
  value: T;
  options: { value: T; label: string; disabled?: boolean; hint?: string }[];
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-white/10 bg-stage-950/60 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={o.disabled}
            title={o.hint}
            onClick={() => onChange(o.value)}
            className={`focus-ring rounded-lg font-semibold transition-colors disabled:opacity-35 ${
              size === "sm" ? "h-9 px-3 text-sm" : "h-11 px-4 text-[0.95rem]"
            } ${active ? "bg-volt text-white shadow-glow" : "text-steel hover:text-bone"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  id: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <label htmlFor={id} className="cursor-pointer">
        <span className="block font-semibold text-bone">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-steel">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`focus-ring relative mt-0.5 h-8 w-14 shrink-0 rounded-full transition-colors ${checked ? "bg-neon" : "bg-amp-600"}`}
      >
        <span
          className={`absolute left-0 top-1 h-6 w-6 rounded-full bg-bone shadow transition-transform ${checked ? "translate-x-7" : "translate-x-1"}`}
        />
      </button>
    </div>
  );
}

export function RangeSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  valueLabel,
  id,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
  valueLabel?: string;
  id: string;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-steel">
          {label}
        </label>
        <span className="display-wide text-lg text-bone">{valueLabel ?? value}</span>
      </div>
      <input
        id={id}
        type="range"
        className="rq-range w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ["--fill" as string]: `${fill}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Stars({ count, size = 22, max = 3 }: { count: number; size?: number; max?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${count} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
            fill={i < count ? "#FF8A2A" : "none"}
            stroke={i < count ? "#FF8A2A" : "#30364A"}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  );
}

export function DifficultyPips({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Difficulty ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`h-2.5 w-1.5 rounded-sm ${i <= level ? "bg-volt" : "bg-amp-600"}`} style={{ height: 6 + i * 2 }} />
      ))}
    </span>
  );
}

/** Back arrow and title used at the top of every inner screen. */
export function PageHeader({ title, back = "/", backLabel = "Back to home", children }: { title: string; back?: string; backLabel?: string; children?: ReactNode }) {
  return (
    <header className="flex items-center gap-3">
      <Link href={back} className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label={backLabel}>
        <Icon name="back" />
      </Link>
      <h1 className="display min-w-0 flex-1 truncate text-4xl text-bone">{title}</h1>
      {children}
    </header>
  );
}

export type IconName = "back" | "mic" | "mic-off" | "tuner" | "settings" | "play" | "pause" | "stop" | "repeat" | "ear" | "expand" | "check" | "home" | "map" | "note" | "game" | "grid" | "band" | "stage" | "duel" | "pencil" | "amp" | "trophy" | "chord" | "fret" | "lock";

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const p: Record<string, ReactNode> = {
    back: <path d="M15 5l-7 7 7 7" />,
    mic: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0014 0M12 18v3" />
      </>
    ),
    "mic-off": (
      <>
        <path d="M9 9V6a3 3 0 016 0v5M15 14.5A3 3 0 019 12" />
        <path d="M5 11a7 7 0 0011.5 5.3M19 11a7 7 0 01-.6 2.8M12 18v3M3 3l18 18" />
      </>
    ),
    tuner: (
      <>
        <path d="M4 17a8 8 0 1116 0" />
        <path d="M12 17l4-6" />
      </>
    ),
    settings: (
      <>
        <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
        <circle cx="16" cy="7" r="2" />
        <circle cx="10" cy="17" r="2" />
      </>
    ),
    play: <path d="M7 4.5v15l12-7.5z" fill="currentColor" />,
    pause: <path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" />,
    stop: <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />,
    repeat: <path d="M17 2l3 3-3 3M4 11V9a4 4 0 014-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 01-4 4H4" />,
    ear: <path d="M7 10a5 5 0 0110 0c0 3-3 4-3 6.5A2.5 2.5 0 019 17M10 10a2 2 0 014 0" />,
    expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
    check: <path d="M5 12.5l4.5 4.5L19 7" />,
    home: <path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6h-6v6H5a1 1 0 01-1-1z" />,
    map: <path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20" />,
    note: (
      <>
        <path d="M9 18V5l11-2v13" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="17.5" cy="16" r="2.5" />
      </>
    ),
    game: (
      <>
        <rect x="2.5" y="7" width="19" height="11" rx="5" />
        <path d="M7 11v3M5.5 12.5h3M15.5 11.5h.01M18 13.5h.01" />
      </>
    ),
    grid: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
    band: (
      <>
        <circle cx="8" cy="15" r="4" />
        <circle cx="17" cy="9" r="3" />
        <path d="M8 11V4M17 12v8" />
      </>
    ),
    stage: <path d="M3 19h18M5 19V9l7-5 7 5v10M9 19v-5h6v5" />,
    duel: <path d="M5 4l7 7M4 8l4-4M19 4l-7 7M20 8l-4-4M7 20l5-5 5 5M12 15v-4" />,
    pencil: <path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />,
    amp: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <circle cx="12" cy="13.5" r="3.5" />
        <path d="M8 8h.01M12 8h.01M16 8h.01" />
      </>
    ),
    trophy: <path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 3M16 6h3a3 3 0 01-3 3M12 13v4M8 20h8" />,
    chord: (
      <>
        <path d="M6 4v16M12 4v16M18 4v16M6 9h12M6 14h12" />
        <circle cx="12" cy="11.5" r="1.6" fill="currentColor" />
      </>
    ),
    fret: <path d="M3 8h18M3 12h18M3 16h18M8 6v12M14 6v12" />,
    lock: (
      <>
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 018 0v3" />
      </>
    ),
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {p[name]}
    </svg>
  );
}
