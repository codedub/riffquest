"use client";
import { STAGES } from "@/lib/game/progression";
import { useProfile } from "@/lib/store/local";

/**
 * Fixed backdrop: a dark stage with two slow light washes and six faint
 * horizontal "strings" (the RiffQuest motif). The light colours follow the
 * stage chosen in the Studio.
 */
export function StageBackground() {
  const profile = useProfile();
  const stage = STAGES.find((s) => s.id === profile.stage) ?? STAGES[0];
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 transition-colors duration-700" style={{ background: `radial-gradient(120% 90% at 10% 0%, ${stage.floor} 0%, #0A1024 45%, #060914 100%)` }} />
      <div className="absolute -left-[15%] -top-[20%] h-[70vh] w-[70vh] rounded-full blur-[120px] animate-drift" style={{ background: stage.lights[0] }} />
      <div className="absolute -bottom-[25%] right-[-10%] h-[60vh] w-[60vh] rounded-full blur-[120px] animate-drift-slow" style={{ background: stage.lights[1] }} />
      <svg className="absolute inset-x-0 bottom-[12%] h-[38vh] w-full opacity-[0.09]" preserveAspectRatio="none" viewBox="0 0 100 60">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <line key={i} x1="0" x2="100" y1={6 + i * 10} y2={6 + i * 10} stroke="#EEF0F7" strokeWidth={0.12 + i * 0.05} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgba(6,9,20,0.8))]" />
    </div>
  );
}
