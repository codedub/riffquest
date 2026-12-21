"use client";
/**
 * AudioEngine: the single owner of the Web Audio graph in the browser.
 *
 *   mic → MediaStreamSource → AnalyserNode (not routed to speakers)
 *                                  │ polled every ~10 ms
 *                                  ▼
 *                     McLeodPitchDetector → NoteTracker → note events
 *
 *   synth / metronome / sound effects → master gain → speakers
 *
 * All processing is local. No audio is recorded, stored or uploaded.
 */
import { McLeodPitchDetector, rms, type PitchResult, brightness } from "./pitch";
import { NoteTracker, StrumDetector, gateFromNoiseFloor, noiseFloorFromSamples, type NoteEvent } from "./tracker";
import { synthesizePluck } from "./synth";
import { midiToFrequency } from "../music/notes";

export type AmpId = "clean" | "crunch" | "lead" | "space";

export type MicState = "idle" | "requesting" | "live" | "denied" | "unsupported" | "insecure" | "error";

export interface LiveFrame {
  time: number;
  rms: number;
  gate: number;
  pitch: PitchResult | null;
  suppressed: boolean;
}

type Listener<T> = (v: T) => void;

const POLL_MS = 10;
const WINDOW = 2048;
/** Longer window for chord checks: 170 ms at 48 kHz resolves low strings. */
export const CHORD_WINDOW = 8192;

class AudioEngine {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private sink: GainNode | null = null;
  private chordAnalyser: AnalyserNode | null = null;
  private rhythmAnalyser: AnalyserNode | null = null;
  private rhythmBuffer: Float32Array<ArrayBuffer> = new Float32Array(1024);
  readonly strums = new StrumDetector(0.006);
  private strumListeners = new Set<Listener<number>>();
  private ampIn: GainNode | null = null;
  amp: AmpId = "clean";
  private chordBuffer: Float32Array<ArrayBuffer> = new Float32Array(CHORD_WINDOW);
  private trackMuted = false;
  private heardSignal = false;
  private silentSince = 0;
  private repairs = 0;
  private buffer: Float32Array<ArrayBuffer> = new Float32Array(WINDOW);
  private detector: McLeodPitchDetector | null = null;
  readonly tracker = new NoteTracker({ gate: 0.01 });
  private timer: ReturnType<typeof setInterval> | null = null;
  private pluckCache = new Map<number, AudioBuffer>();
  private suppressUntil = 0;

  micState: MicState = "idle";
  micError = "";
  /** When true the player is on headphones, so app audio cannot leak into the mic. */
  headphones = false;

  private frameListeners = new Set<Listener<LiveFrame>>();
  private noteListeners = new Set<Listener<NoteEvent>>();
  private stateListeners = new Set<Listener<MicState>>();
  private onsetListeners = new Set<Listener<number>>();
  lastFrame: LiveFrame | null = null;

  constructor() {
    this.tracker.onOnset((t) => this.onsetListeners.forEach((fn) => fn(t)));
  }

  /** Must be called from a user gesture on iOS Safari. */
  async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const Ctor: typeof AudioContext =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor({ latencyHint: "interactive" });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.buildAmp();
    }
    if (this.ctx.state !== "running") await this.ctx.resume();
    return this.ctx;
  }

  /** Audio clock in milliseconds. */
  now(): number {
    return this.ctx ? this.ctx.currentTime * 1000 : performance.now();
  }

  /** Estimated time from a sound leaving the app to reaching the speaker. */
  outputLatencyMs(): number {
    if (!this.ctx) return 0;
    const c = this.ctx as AudioContext & { outputLatency?: number };
    return ((c.outputLatency ?? 0) + (c.baseLatency ?? 0)) * 1000;
  }

  setLevels(noiseFloor: number, sensitivity: number): void {
    this.tracker.setGate(gateFromNoiseFloor(noiseFloor, sensitivity));
    this.strums.gate = this.tracker.gate * 0.6;
  }

  async startMic(): Promise<MicState> {
    if (this.micState === "live") return this.micState;
    if (typeof window === "undefined") return this.setState("unsupported");
    if (!window.isSecureContext) return this.setState("insecure");
    if (!navigator.mediaDevices?.getUserMedia) return this.setState("unsupported");
    this.setState("requesting");
    try {
      // 1. Microphone first. On iPad/iPhone Safari, an AudioContext that was
      //    created before the microphone opened can deliver silence, so the
      //    context is (re)built after the stream exists.
      const raw = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: raw });
      } catch (e) {
        if ((e as Error).name === "OverconstrainedError") this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        else throw e;
      }
      await this.rebuildContext();
      this.wireInput();
      const track = this.stream.getAudioTracks()[0];
      track?.addEventListener("ended", () => this.stopMic("error"));
      track?.addEventListener("mute", () => (this.trackMuted = true));
      track?.addEventListener("unmute", () => (this.trackMuted = false));
      this.installResumeHandlers();
      this.timer = setInterval(() => this.poll(), POLL_MS);
      return this.setState("live");
    } catch (e) {
      const err = e as Error;
      this.micError = err.message || err.name;
      if (err.name === "NotAllowedError" || err.name === "SecurityError") return this.setState("denied");
      return this.setState("error");
    }
  }

  /** Close any existing context and start a fresh one (keeps the master output chain). */
  private async rebuildContext(): Promise<AudioContext> {
    if (this.ctx) {
      try {
        await this.ctx.close();
      } catch {
        /* already closed */
      }
      this.ctx = null;
      this.pluckCache.clear();
    }
    return this.ensureContext();
  }

  /**
   * mic → analyser → silent gain → speakers. Safari only processes nodes that
   * lead to the destination; without this sink the analyser reads all zeros.
   * The gain is 0, so nothing from the microphone is ever heard.
   */
  private wireInput(): void {
    const ctx = this.ctx!;
    this.source?.disconnect();
    this.source = ctx.createMediaStreamSource(this.stream!);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = WINDOW;
    this.analyser.smoothingTimeConstant = 0;
    this.sink = ctx.createGain();
    this.sink.gain.value = 0;
    this.chordAnalyser = ctx.createAnalyser();
    this.chordAnalyser.fftSize = CHORD_WINDOW;
    this.chordAnalyser.smoothingTimeConstant = 0;
    // Low band (< 600 Hz) for strum timing: guitar strums are strong here, the app's ticks are not
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 600;
    this.rhythmAnalyser = ctx.createAnalyser();
    this.rhythmAnalyser.fftSize = 1024;
    this.rhythmAnalyser.smoothingTimeConstant = 0;
    this.source.connect(lp).connect(this.rhythmAnalyser);
    this.rhythmAnalyser.connect(this.sink);
    this.source.connect(this.analyser);
    this.source.connect(this.chordAnalyser);
    this.analyser.connect(this.sink);
    this.chordAnalyser.connect(this.sink);
    this.sink.connect(ctx.destination);
    this.detector = new McLeodPitchDetector({ sampleRate: ctx.sampleRate, windowSize: WINDOW });
    this.tracker.reset();
    this.silentSince = 0;
    this.heardSignal = false;
  }

  private resumeInstalled = false;
  /** iOS suspends or "interrupts" audio when the app is backgrounded or a call comes in. */
  private installResumeHandlers(): void {
    if (this.resumeInstalled) return;
    this.resumeInstalled = true;
    const resume = () => {
      if (this.ctx && this.ctx.state !== "running" && this.micState === "live") this.ctx.resume().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && resume());
    window.addEventListener("pointerdown", resume, { passive: true });
    window.addEventListener("focus", resume);
  }

  /** The latest ~170 ms of microphone audio, for chord checking. */
  captureChordWindow(): { samples: Float32Array; sampleRate: number } | null {
    if (!this.chordAnalyser || !this.ctx) return null;
    this.chordAnalyser.getFloatTimeDomainData(this.chordBuffer);
    return { samples: Float32Array.from(this.chordBuffer), sampleRate: this.ctx.sampleRate };
  }

  /** Strum a chord on the built-in guitar sound (thickest string first). */
  playStrum(midis: number[], atMs?: number): number {
    let end = 0;
    const start = atMs ?? this.now() + 20;
    midis.forEach((m, i) => {
      end = this.playNote(m, { atMs: start + i * 28, durationMs: 1600, gain: 0.55 });
    });
    return end;
  }

  /** What the Sound check shows when the microphone seems silent. */
  diagnostics(): { contextState: string; sampleRate: number; receiving: boolean; trackMuted: boolean; device: string; repaired: boolean } {
    const track = this.stream?.getAudioTracks()[0];
    return {
      contextState: this.ctx?.state ?? "none",
      sampleRate: this.ctx?.sampleRate ?? 0,
      receiving: this.heardSignal,
      trackMuted: this.trackMuted || Boolean(track?.muted),
      device: track?.label || "unknown",
      repaired: this.repairs > 0,
    };
  }

  stopMic(next: MicState = "idle"): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.source?.disconnect();
    this.sink?.disconnect();
    this.sink = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.setState(next);
  }

  private setState(s: MicState): MicState {
    this.micState = s;
    this.stateListeners.forEach((fn) => fn(s));
    return s;
  }

  private poll(): void {
    if (!this.analyser || !this.detector) return;
    if (this.ctx && this.ctx.state !== "running") this.ctx.resume().catch(() => undefined);
    this.analyser.getFloatTimeDomainData(this.buffer);
    const level = rms(this.buffer);
    const time = this.now();
    // Watchdog: a live microphone is never exactly silent. If it is, rebuild the graph once.
    if (level > 0) {
      this.heardSignal = true;
      this.silentSince = 0;
    } else if (!this.heardSignal) {
      const nowMs = performance.now();
      if (!this.silentSince) this.silentSince = nowMs;
      else if (nowMs - this.silentSince > 2500 && this.repairs < 2) {
        this.repairs++;
        this.silentSince = 0;
        this.rebuildContext().then(() => this.wireInput());
        return;
      }
    }
    const suppressed = time < this.suppressUntil;
    const pitch = level >= this.tracker.gate * 0.8 ? this.detector.detect(this.buffer) : null;
    const frame: LiveFrame = { time, rms: level, gate: this.tracker.gate, pitch, suppressed };
    this.lastFrame = frame;
    this.frameListeners.forEach((fn) => fn(frame));
    const ev = this.tracker.process({ time, rms: level, pitch, suppressed, brightness: brightness(this.buffer) });
    if (ev) this.noteListeners.forEach((fn) => fn(ev));
    if (this.rhythmAnalyser && this.strumListeners.size > 0 && !suppressed) {
      this.rhythmAnalyser.getFloatTimeDomainData(this.rhythmBuffer);
      if (this.strums.process(time, rms(this.rhythmBuffer))) this.strumListeners.forEach((fn) => fn(time));
    }
  }

  onFrame(fn: Listener<LiveFrame>): () => void {
    this.frameListeners.add(fn);
    return () => this.frameListeners.delete(fn);
  }
  onNote(fn: Listener<NoteEvent>): () => void {
    this.noteListeners.add(fn);
    return () => this.noteListeners.delete(fn);
  }
  onOnset(fn: Listener<number>): () => void {
    this.onsetListeners.add(fn);
    return () => this.onsetListeners.delete(fn);
  }
  /** Strum onsets from the low band (rhythm exercises). */
  onStrum(fn: Listener<number>): () => void {
    this.strumListeners.add(fn);
    return () => this.strumListeners.delete(fn);
  }

  onState(fn: Listener<MicState>): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  /** Ignore the microphone until `untilMs` (audio clock) unless on headphones. */
  suppress(untilMs: number): void {
    if (this.headphones) return;
    this.suppressUntil = Math.max(this.suppressUntil, untilMs);
  }

  clearSuppression(): void {
    this.suppressUntil = 0;
  }

  /* ---------------- Output ---------------- */

  private pluckBuffer(midi: number): AudioBuffer {
    const cached = this.pluckCache.get(midi);
    if (cached) return cached;
    const ctx = this.ctx!;
    const data = synthesizePluck({ frequency: midiToFrequency(midi), sampleRate: ctx.sampleRate, durationSec: 2.5 });
    const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buf.copyToChannel(data, 0);
    this.pluckCache.set(midi, buf);
    return buf;
  }

  /**
   * Play a guitar note. `atMs` is on the audio clock (default: now).
   * The microphone is muted for scoring while the note rings, unless on headphones.
   */
  playNote(midi: number, opts: { atMs?: number; durationMs?: number; gain?: number; suppress?: boolean } = {}): number {
    const ctx = this.ctx;
    if (!ctx || !this.master) return 0;
    const start = Math.max(ctx.currentTime, (opts.atMs ?? 0) / 1000);
    const dur = (opts.durationMs ?? 1500) / 1000;
    const src = ctx.createBufferSource();
    src.buffer = this.pluckBuffer(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.gain ?? 0.8, start);
    g.gain.setValueAtTime(opts.gain ?? 0.8, start + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.12);
    src.connect(g).connect(this.ampIn ?? this.master);
    src.start(start);
    src.stop(start + dur + 0.15);
    const endMs = (start + dur + 0.2) * 1000;
    if (opts.suppress !== false) this.suppress(endMs);
    return endMs;
  }

  /** Virtual amps colour the built-in guitar sound (unlocked by level). */
  setAmp(id: AmpId): void {
    if (this.amp === id) return;
    this.amp = id;
    if (this.ctx) this.buildAmp();
  }

  private buildAmp(): void {
    const ctx = this.ctx!;
    this.ampIn?.disconnect();
    const input = ctx.createGain();
    if (this.amp === "clean") {
      input.connect(this.master!);
    } else {
      const drive = this.amp === "crunch" ? 6 : this.amp === "lead" ? 30 : 2;
      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i++) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        curve[i] = Math.tanh(drive * x) / Math.tanh(drive);
      }
      shaper.curve = curve;
      const tone = ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = this.amp === "lead" ? 3800 : 5200;
      const level = ctx.createGain();
      level.gain.value = this.amp === "lead" ? 0.45 : 0.6;
      input.connect(shaper).connect(tone).connect(level).connect(this.master!);
      if (this.amp === "space" || this.amp === "lead") {
        const delay = ctx.createDelay(1);
        delay.delayTime.value = this.amp === "space" ? 0.32 : 0.22;
        const fb = ctx.createGain();
        fb.gain.value = this.amp === "space" ? 0.38 : 0.2;
        level.connect(delay).connect(fb).connect(delay);
        fb.connect(this.master!);
      }
    }
    this.ampIn = input;
  }

  /** High tick (energy above 3 kHz) for rhythm work: the strum detector cannot hear it. */
  playTick(atMs: number, accent = false): void {
    this.noiseHit(atMs, { type: "highpass", freq: accent ? 5500 : 7000, q: 0.7, len: 0.025, gain: accent ? 1.1 : 0.7, decay: 8 });
  }

  /** Synth drums for the Jam Room (kick, snare, hat). */
  playDrum(kind: "kick" | "snare" | "hat", atMs: number, gain = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = Math.max(ctx.currentTime, atMs / 1000);
    if (kind === "hat") return this.noiseHit(atMs, { type: "highpass", freq: 7000, q: 0.7, len: 0.05, gain: 0.5 * gain, decay: 6 });
    if (kind === "snare") this.noiseHit(atMs, { type: "bandpass", freq: 1800, q: 0.8, len: 0.16, gain: 0.9 * gain, decay: 3 });
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = kind === "kick" ? "sine" : "triangle";
    o.frequency.setValueAtTime(kind === "kick" ? 130 : 200, t);
    o.frequency.exponentialRampToValueAtTime(kind === "kick" ? 45 : 140, t + (kind === "kick" ? 0.18 : 0.08));
    g.gain.setValueAtTime((kind === "kick" ? 1 : 0.35) * gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === "kick" ? 0.35 : 0.12));
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.4);
  }

  /** Simple bass voice for the backing band. */
  playBass(midi: number, atMs: number, durationMs: number, gain = 0.5): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = Math.max(ctx.currentTime, atMs / 1000);
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = midiToFrequency(midi);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 700;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.setValueAtTime(gain, t + durationMs / 1000 - 0.05);
    g.gain.linearRampToValueAtTime(0, t + durationMs / 1000);
    o.connect(lp).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + durationMs / 1000 + 0.05);
  }

  private noiseHit(atMs: number, o: { type: BiquadFilterType; freq: number; q: number; len: number; gain: number; decay: number }): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = Math.max(ctx.currentTime, atMs / 1000);
    const len = Math.floor(ctx.sampleRate * o.len);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, o.decay);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = o.type;
    f.frequency.value = o.freq;
    f.Q.value = o.q;
    const g = ctx.createGain();
    g.gain.value = o.gain;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  /** Unpitched woodblock-style click so it cannot be mistaken for a note. */
  playClick(atMs: number, accent = false): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = Math.max(ctx.currentTime, atMs / 1000);
    const len = Math.floor(ctx.sampleRate * 0.03);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = accent ? 3200 : 2200;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = accent ? 1.4 : 0.9;
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);
  }

  /** Short reward sounds, pitched above the detector's range (>900 Hz). */
  playSfx(kind: "hit" | "miss" | "complete" | "tap"): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + 0.005;
    const tone = (freq: number, at: number, len: number, gain: number, type: OscillatorType = "sine") => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(gain, at + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(this.master!);
      o.start(at);
      o.stop(at + len + 0.02);
    };
    switch (kind) {
      case "hit":
        tone(1567.98, t0, 0.09, 0.12);
        tone(2349.32, t0 + 0.05, 0.12, 0.1);
        break;
      case "miss":
        tone(1046.5, t0, 0.12, 0.06, "triangle");
        tone(987.77, t0 + 0.06, 0.14, 0.05, "triangle");
        break;
      case "tap":
        tone(1975.53, t0, 0.05, 0.05);
        break;
      case "complete":
        [1318.51, 1567.98, 1975.53, 2637.02].forEach((f, i) => tone(f, t0 + i * 0.09, 0.35, 0.1));
        // Celebration notes are in guitar range, so mute scoring briefly.
        this.suppress(this.now() + 600);
        break;
    }
  }

  /**
   * Measure background noise for `ms` milliseconds. The room should be quiet.
   * Returns the 90th-percentile RMS level.
   */
  measureNoise(ms = 2000): Promise<number> {
    return new Promise((resolve) => {
      const levels: number[] = [];
      const off = this.onFrame((f) => levels.push(f.rms));
      setTimeout(() => {
        off();
        resolve(noiseFloorFromSamples(levels));
      }, ms);
    });
  }
}

let instance: AudioEngine | null = null;

export function getAudioEngine(): AudioEngine {
  if (typeof window === "undefined") throw new Error("AudioEngine is browser-only");
  if (!instance) instance = new AudioEngine();
  return instance;
}

export type { AudioEngine };
