"use client";
import { getAudioEngine, type LiveFrame, type MicState } from "@/lib/audio/engine";
import { useMicState } from "@/lib/audio/hooks";
import { Button, Icon } from "./ui";

const MESSAGES: Record<Exclude<MicState, "live" | "idle" | "requesting">, { title: string; body: string }> = {
  denied: {
    title: "The microphone is blocked",
    body: "Allow microphone access for this site in your browser settings, then reload. On iPad: Settings › Safari › Microphone. You can still practise with the “I played it” button.",
  },
  insecure: {
    title: "The microphone needs a secure connection",
    body: "Open RiffQuest over https:// (or on this computer at localhost). Browsers only allow the microphone on secure pages.",
  },
  unsupported: {
    title: "This browser cannot use the microphone",
    body: "Try the latest Safari on iPad or iPhone, or Chrome, Edge or Firefox on a computer or Android device.",
  },
  error: {
    title: "The microphone stopped working",
    body: "Check that no other app is using it, then try again.",
  },
};

/** Request microphone access and explain clearly when it cannot be used. */
export function MicPanel({ compact = false }: { compact?: boolean }) {
  const state = useMicState();
  if (state === "live") return null;
  const msg = state === "idle" || state === "requesting" ? null : MESSAGES[state];
  return (
    <div className={`panel flex flex-col gap-3 ${compact ? "p-4" : "p-5 sm:p-6"}`} role={msg ? "alert" : undefined}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full ${msg ? "bg-blaze/15 text-blaze" : "bg-volt/15 text-volt-light"}`}>
          <Icon name={msg ? "mic-off" : "mic"} />
        </span>
        <div>
          <p className="font-semibold text-bone">{msg ? msg.title : "Let RiffQuest hear your guitar"}</p>
          <p className="mt-1 text-sm text-steel">
            {msg
              ? msg.body
              : "Your device’s microphone listens to the notes you play. Sound is checked on this device and never recorded or sent anywhere."}
          </p>
        </div>
      </div>
      {(state === "idle" || state === "requesting" || state === "error") && (
        <Button variant="primary" size="lg" disabled={state === "requesting"} onClick={() => getAudioEngine().startMic()}>
          <Icon name="mic" />
          {state === "requesting" ? "Waiting for permission…" : "Turn on the microphone"}
        </Button>
      )}
    </div>
  );
}

/** Horizontal input level with the current gate marked. */
export function LevelMeter({ frame, className = "" }: { frame: LiveFrame | null; className?: string }) {
  const toPct = (v: number) => Math.min(100, Math.max(0, ((20 * Math.log10(Math.max(v, 1e-5)) + 60) / 60) * 100));
  const level = frame ? toPct(frame.rms) : 0;
  const gate = frame ? toPct(frame.gate) : 0;
  const over = frame ? frame.rms >= frame.gate : false;
  return (
    <div className={`relative h-3 w-full overflow-hidden rounded-full bg-stage-950 ${className}`} role="meter" aria-label="Microphone level" aria-valuenow={Math.round(level)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-[width] duration-75 ${over ? "bg-neon" : "bg-steel-dim"}`} style={{ width: `${level}%` }} />
      <div className="absolute inset-y-0 w-0.5 bg-blaze" style={{ left: `${gate}%` }} title="Notes quieter than this are ignored" />
    </div>
  );
}
