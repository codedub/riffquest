/**
 * Fixed backdrop: navy-to-charcoal stage, two slow light washes, and six faint
 * horizontal "strings" running across the page (the RiffQuest motif).
 */
export function StageBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_10%_0%,#172144_0%,#0A1024_45%,#060914_100%)]" />
      <div className="absolute -left-[15%] -top-[20%] h-[70vh] w-[70vh] rounded-full bg-volt/20 blur-[120px] animate-drift" />
      <div className="absolute -bottom-[25%] right-[-10%] h-[60vh] w-[60vh] rounded-full bg-neon/10 blur-[120px] animate-drift-slow" />
      <svg className="absolute inset-x-0 bottom-[12%] h-[38vh] w-full opacity-[0.09]" preserveAspectRatio="none" viewBox="0 0 100 60">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <line key={i} x1="0" x2="100" y1={6 + i * 10} y2={6 + i * 10} stroke="#EEF0F7" strokeWidth={0.12 + i * 0.05} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgba(6,9,20,0.8))]" />
    </div>
  );
}
