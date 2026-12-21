/**
 * Offline analysis: run the same detector + tracker pipeline the browser uses
 * over a complete buffer. Used by unit tests and by scripts that verify the
 * synthetic audio fixtures for browser tests.
 */
import { McLeodPitchDetector, brightness, rms } from "./pitch";
import { NoteTracker, type NoteEvent, type TrackerOptions } from "./tracker";

export interface OfflineOptions {
  sampleRate: number;
  windowSize?: number;
  /** Samples between analysis frames. 480 = 10 ms at 48 kHz, close to the browser poll rate. */
  hop?: number;
  tracker?: Partial<TrackerOptions>;
}

export function analyseBuffer(signal: Float32Array, opts: OfflineOptions): NoteEvent[] {
  const W = opts.windowSize ?? 2048;
  const hop = opts.hop ?? Math.round(opts.sampleRate / 100);
  const detector = new McLeodPitchDetector({ sampleRate: opts.sampleRate, windowSize: W });
  const tracker = new NoteTracker({ gate: 0.01, ...opts.tracker });
  const events: NoteEvent[] = [];
  const frame = new Float32Array(W);
  for (let end = W; end <= signal.length; end += hop) {
    frame.set(signal.subarray(end - W, end));
    const level = rms(frame);
    const pitch = level >= tracker.gate ? detector.detect(frame) : null;
    const time = (end / opts.sampleRate) * 1000;
    const ev = tracker.process({ time, rms: level, pitch, brightness: brightness(frame) });
    if (ev) events.push(ev);
  }
  return events;
}
