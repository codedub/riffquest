/**
 * Core note maths. Equal temperament, A4 = 440 Hz, MIDI note numbers.
 * E2 (low E string) = MIDI 40, A4 = MIDI 69.
 */

export const A4_FREQUENCY = 440;
export const A4_MIDI = 69;

export const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export function midiToFrequency(midi: number, a4 = A4_FREQUENCY): number {
  return a4 * Math.pow(2, (midi - A4_MIDI) / 12);
}

/** Fractional MIDI value for a frequency (69.0 = A4). */
export function frequencyToMidiFloat(frequency: number, a4 = A4_FREQUENCY): number {
  return A4_MIDI + 12 * Math.log2(frequency / a4);
}

export function frequencyToMidi(frequency: number, a4 = A4_FREQUENCY): number {
  return Math.round(frequencyToMidiFloat(frequency, a4));
}

/** Cents from reference to frequency. Positive = sharp. */
export function centsBetween(frequency: number, reference: number): number {
  return 1200 * Math.log2(frequency / reference);
}

/** Cents deviation of a frequency from its nearest equal-tempered note. */
export function centsOffNearest(frequency: number): { midi: number; cents: number } {
  const f = frequencyToMidiFloat(frequency);
  const midi = Math.round(f);
  return { midi, cents: (f - midi) * 100 };
}

export function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function octaveOf(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

/** "E2", "F#3" etc. */
export function noteName(midi: number, withOctave = true): string {
  const name = SHARP_NAMES[pitchClass(midi)];
  return withOctave ? `${name}${octaveOf(midi)}` : name;
}

/** Parse "E2", "F#3", "Bb3". */
export function parseNoteName(name: string): number {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(name.trim());
  if (!m) throw new Error(`Invalid note name: ${name}`);
  const base = SHARP_NAMES.indexOf(m[1].toUpperCase() as (typeof SHARP_NAMES)[number]);
  const accidental = m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0;
  const octave = parseInt(m[3], 10);
  return (octave + 1) * 12 + base + accidental;
}

/**
 * True if two notes match. With allowOctave, notes of the same pitch class one
 * octave apart also count. Phone microphones often under-report the fundamental
 * of a low acoustic string, so beginners are not penalised for octave errors
 * unless strict mode is on.
 */
export function notesMatch(detected: number, expected: number, allowOctave: boolean): boolean {
  if (detected === expected) return true;
  if (!allowOctave) return false;
  return Math.abs(detected - expected) === 12;
}
