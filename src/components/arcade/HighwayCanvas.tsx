"use client";
/**
 * Riff Runner's 3D-style note highway, drawn on a canvas.
 * Notes travel from the horizon towards the hit line; each column is a string.
 * Everything per-frame lives in refs, so React only re-renders on game events.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { TimedNote } from "@/lib/lesson/timeline";
import type { StringNumber } from "@/lib/music/guitar";
import { LANE_COLOURS } from "../NoteViews";

export type GemState = "pending" | "current" | "hit" | "missed";

export interface HighwayHandle {
  burst(noteIndex: number, label: string): void;
  nudge(noteIndex: number): void;
}

interface Props {
  notes: TimedNote[];
  /** Current position in beats (called every frame). */
  getBeat: () => number;
  /** Gem states, read every frame. */
  states: React.RefObject<GemState[]>;
  beatsPerBar: number;
  handedness: "right" | "left";
  reducedMotion: boolean;
  lookAhead?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  colour: string;
}

interface Float {
  text: string;
  lane: number;
  age: number;
  colour: string;
}

const STRING_NAMES: Record<StringNumber, string> = { 1: "e", 2: "B", 3: "G", 4: "D", 5: "A", 6: "E" };

export const HighwayCanvas = forwardRef<HighwayHandle, Props>(function HighwayCanvas(
  { notes, getBeat, states, beatsPerBar, handedness, reducedMotion, lookAhead = 4 },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const floats = useRef<Float[]>([]);
  const laneFlash = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const laneShake = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const geometry = useRef({ W: 0, H: 0, cx: 0, hitY: 0, horizonY: 0, laneW: 0 });

  /** Lane 0..5 from left to right. Right-handed: low E on the left. */
  const laneOf = (s: StringNumber) => (handedness === "left" ? s - 1 : 6 - s);

  useImperativeHandle(ref, () => ({
    burst(i, label) {
      const n = notes[i];
      if (!n) return;
      const lane = laneOf(n.string);
      laneFlash.current[lane] = 1;
      const { cx, hitY, laneW } = geometry.current;
      const x = cx + (lane - 2.5) * laneW;
      const colour = LANE_COLOURS[n.string];
      if (!reducedMotion) {
        for (let k = 0; k < 18; k++) {
          const a = Math.random() * Math.PI * 2;
          const v = 2 + Math.random() * 5;
          particles.current.push({ x, y: hitY, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, life: 1, colour });
        }
      }
      floats.current.push({ text: label, lane, age: 0, colour });
    },
    nudge(i) {
      const n = notes[i];
      if (n) laneShake.current[laneOf(n.string)] = 1;
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = r.width;
      const H = r.height;
      geometry.current = { W, H, cx: W / 2, hitY: H * 0.84, horizonY: H * 0.06, laneW: Math.min(W * 0.12, H * 0.2) };
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const FAR = 0.3;
    const project = (z: number) => {
      const { hitY, horizonY } = geometry.current;
      const zz = Math.max(-0.25, z);
      const t = zz >= 0 ? (1 - 1 / (1 + 2 * zz)) * 1.5 : zz * 0.9;
      const y = hitY - (hitY - horizonY) * t;
      const p = 1 - (1 - FAR) * Math.max(0, Math.min(1, t));
      return { y, p };
    };
    const laneX = (lane: number, p: number) => geometry.current.cx + (lane - 2.5) * geometry.current.laneW * p;

    const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    const draw = () => {
      const { W, H, hitY, horizonY, laneW } = geometry.current;
      const beat = getBeat();
      const st = states.current ?? [];
      ctx.clearRect(0, 0, W, H);

      // Sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#060914");
      sky.addColorStop(1, "#0F1733");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Highway surface
      const top = project(1);
      const bottomY = H;
      const half = laneW * 3.2;
      ctx.beginPath();
      ctx.moveTo(geometry.current.cx - half * top.p, horizonY);
      ctx.lineTo(geometry.current.cx + half * top.p, horizonY);
      ctx.lineTo(geometry.current.cx + half * 1.12, bottomY);
      ctx.lineTo(geometry.current.cx - half * 1.12, bottomY);
      ctx.closePath();
      const road = ctx.createLinearGradient(0, horizonY, 0, H);
      road.addColorStop(0, "rgba(23,33,68,0.2)");
      road.addColorStop(1, "rgba(23,33,68,0.95)");
      ctx.fillStyle = road;
      ctx.fill();

      // Beat lines
      for (let b = Math.ceil(beat - 1); b < beat + lookAhead; b++) {
        const { y, p } = project((b - beat) / lookAhead);
        if (y < horizonY) continue;
        const bar = b % beatsPerBar === 0;
        ctx.strokeStyle = bar ? "rgba(195,160,255,0.45)" : "rgba(195,160,255,0.14)";
        ctx.lineWidth = bar ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(geometry.current.cx - half * p, y);
        ctx.lineTo(geometry.current.cx + half * p, y);
        ctx.stroke();
      }

      // Lanes
      for (let lane = 0; lane < 6; lane++) {
        const s = (handedness === "left" ? lane + 1 : 6 - lane) as StringNumber;
        const col = LANE_COLOURS[s];
        ctx.strokeStyle = col + "55";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(laneX(lane, top.p), horizonY);
        ctx.lineTo(laneX(lane, 1.1), H);
        ctx.stroke();
      }

      // Hit line and targets
      ctx.fillStyle = "rgba(238,240,247,0.85)";
      ctx.fillRect(geometry.current.cx - half, hitY - 2, half * 2, 4);
      for (let lane = 0; lane < 6; lane++) {
        const s = (handedness === "left" ? lane + 1 : 6 - lane) as StringNumber;
        const col = LANE_COLOURS[s];
        const flash = laneFlash.current[lane];
        const shake = laneShake.current[lane];
        const x = laneX(lane, 1) + (shake > 0 ? Math.sin(shake * 40) * 5 * shake : 0);
        ctx.beginPath();
        ctx.arc(x, hitY, laneW * 0.32 + flash * 8, 0, Math.PI * 2);
        ctx.fillStyle = flash > 0 ? col : "#0A1024";
        ctx.globalAlpha = flash > 0 ? 0.35 + flash * 0.65 : 1;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 3;
        ctx.strokeStyle = shake > 0 ? "#FF8A2A" : col;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = `800 ${Math.round(laneW * 0.24)}px "Manrope Variable", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(STRING_NAMES[s], x, hitY + laneW * 0.62);
        laneFlash.current[lane] = Math.max(0, flash - 0.06);
        laneShake.current[lane] = Math.max(0, shake - 0.05);
      }

      // Notes, far to near
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        const z = (n.beat - beat) / lookAhead;
        if (z > 1.02 || z < -0.3) continue;
        const state = st[i] ?? "pending";
        if (state === "hit") continue;
        const lane = laneOf(n.string);
        const { y, p } = project(z);
        const x = laneX(lane, p);
        const col = state === "missed" ? "#30364A" : LANE_COLOURS[n.string];
        // Sustain tail
        if (n.beats >= 1 && state !== "missed") {
          const end = project((n.beat + n.beats * 0.85 - beat) / lookAhead);
          ctx.strokeStyle = col + "88";
          ctx.lineWidth = Math.max(3, laneW * 0.16 * p);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(laneX(lane, end.p), Math.max(horizonY, end.y));
          ctx.stroke();
        }
        const w = laneW * 0.78 * p;
        const h = laneW * 0.5 * p;
        ctx.globalAlpha = z < 0 ? Math.max(0, 1 + z * 3) : Math.min(1, (1.02 - z) * 6);
        if (state === "current") {
          ctx.shadowColor = col;
          ctx.shadowBlur = 18;
        }
        roundRect(x - w / 2, y - h / 2, w, h, h * 0.35);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = state === "current" ? 3 : 1.5;
        ctx.strokeStyle = state === "current" ? "#FFFFFF" : "rgba(255,255,255,0.35)";
        ctx.stroke();
        ctx.fillStyle = "#060914";
        ctx.font = `900 ${Math.round(h * 0.72)}px "Manrope Variable", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(n.fret), x, y + 1);
        ctx.textBaseline = "alphabetic";
        ctx.globalAlpha = 1;
      }

      // Particles
      particles.current = particles.current.filter((pt) => pt.life > 0);
      for (const pt of particles.current) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.25;
        pt.life -= 0.03;
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.colour;
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;

      // Floating judgements
      floats.current = floats.current.filter((f) => f.age < 1);
      for (const f of floats.current) {
        f.age += 0.025;
        ctx.globalAlpha = 1 - f.age;
        ctx.fillStyle = f.colour;
        ctx.font = `900 ${Math.round(laneW * 0.3)}px "Saira Variable", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText(f.text, laneX(f.lane, 1), hitY - laneW * 0.6 - f.age * 40);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, getBeat, states, beatsPerBar, handedness, lookAhead]);

  return <canvas ref={canvasRef} className="block h-full w-full" role="img" aria-label="Riff Runner note highway" />;
});
