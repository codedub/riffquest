"use client";
import { useEffect, useState } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState } from "@/lib/audio/hooks";

/**
 * Shown when the microphone is switched on but no sound is arriving.
 * Lists the usual iPad causes and the technical details to send back.
 */
export function MicHealth({ always = false }: { always?: boolean }) {
  const mic = useMicState();
  const [d, setD] = useState<ReturnType<ReturnType<typeof getAudioEngine>["diagnostics"]> | null>(null);
  const [since, setSince] = useState(0);

  useEffect(() => {
    if (mic !== "live") return;
    const started = performance.now();
    setSince(started);
    const t = setInterval(() => setD(getAudioEngine().diagnostics()), 1000);
    return () => clearInterval(t);
  }, [mic]);

  if (mic !== "live" || !d) return null;
  const silent = !d.receiving && performance.now() - since > 3500;
  if (!silent && !always) return null;

  return (
    <div className={`rounded-2xl border p-4 text-sm ${silent ? "border-blaze/40 bg-blaze/10" : "border-white/10 bg-stage-900"}`} role={silent ? "alert" : undefined} data-testid="mic-health">
      {silent ? (
        <>
          <p className="font-semibold text-bone">The microphone is on, but no sound is reaching RiffQuest.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-steel">
            <li>Bluetooth headphones or AirPods connected? The iPad then listens through their microphone. Disconnect them, or play near them.</li>
            <li>Another app (FaceTime, a video call, Voice Memos) may be using the microphone. Close it.</li>
            <li>In Safari tap “aA” in the address bar, then Website Settings, and set Microphone to Allow. Then reload the page.</li>
            <li>Check Settings › Privacy &amp; Security › Microphone and Settings › Safari › Microphone.</li>
            <li>Still silent? Close the Safari tab completely and open RiffQuest again.</li>
          </ul>
        </>
      ) : (
        <p className="font-semibold text-neon">Microphone signal is arriving.</p>
      )}
      <p className="mt-3 text-xs text-steel-dim" data-testid="mic-details">
        Details: audio {d.contextState}, {d.sampleRate} Hz, input “{d.device}”{d.trackMuted ? ", muted by the system" : ""}
        {d.repaired ? ", restarted automatically" : ""}.
      </p>
    </div>
  );
}
