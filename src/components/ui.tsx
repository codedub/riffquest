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

export function Icon({ name, size = 20 }: { name: "back" | "mic" | "mic-off" | "tuner" | "settings" | "play" | "pause" | "stop" | "repeat" | "ear" | "expand" | "check"; size?: number }) {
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
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {p[name]}
    </svg>
  );
}
