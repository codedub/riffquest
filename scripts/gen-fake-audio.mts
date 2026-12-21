/**
 * Generates SIMULATED guitar audio for browser tests. Chrome plays this file as
 * if it were the microphone (--use-file-for-fake-audio-capture). These are
 * synthesised Karplus-Strong plucks, not recordings of a real guitar.
 *
 * Run: node scripts/gen-fake-audio.mts
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { synthesizePluck, mixInto } from "../src/lib/audio/synth.ts";

const SR = 48000;
const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function writeWav(path: string, data: Float32Array) {
  const buf = Buffer.alloc(44 + data.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + data.length * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[i])) * 32767), 44 + i * 2);
  writeFileSync(path, buf);
}

function sequence(midis: number[], gapSec: number, leadSec = 0.6): Float32Array {
  const total = leadSec + midis.length * gapSec + 0.4;
  const out = new Float32Array(Math.ceil(total * SR));
  midis.forEach((m, i) => {
    const pluck = synthesizePluck({ frequency: midiToHz(m), sampleRate: SR, durationSec: gapSec * 0.95, amplitude: 0.5, seed: i + 1 });
    mixInto(out, pluck, leadSec + i * gapSec, SR);
  });
  // light room noise so the noise gate has something to ignore
  let s = 12345;
  for (let i = 0; i < out.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    out[i] += 0.0015 * ((s / 4294967296) * 2 - 1);
  }
  return out;
}

mkdirSync("tests/e2e/fixtures", { recursive: true });
// String Roll Call: E2 A2 D3 G3 B3 E4, then back down
const rollCall = [40, 45, 50, 55, 59, 64, 64, 59, 55, 50, 45, 40];
writeWav("tests/e2e/fixtures/string-roll-call.wav", sequence(rollCall, 0.9));
console.log("Wrote tests/e2e/fixtures/string-roll-call.wav (simulated plucks)");
