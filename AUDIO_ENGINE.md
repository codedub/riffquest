# Audio engine

## 1. Pipeline

```
getUserMedia (echoCancellation, noiseSuppression, autoGainControl all OFF)
  → MediaStreamAudioSourceNode
  → AnalyserNode (fftSize 2048, no smoothing; not connected to the speakers)
  → poll every 10 ms: copy latest 2048 samples
      → RMS level
      → McLeodPitchDetector (only when level ≥ 0.8 × gate)
      → NoteTracker → NoteEvent { kind, midi, frequency, cents, clarity, time }
  → Player / Tuner / Sound check
```

Browser voice processing is switched off because noise suppression treats a sustained guitar note as noise and fades it out, and automatic gain control distorts the onset levels. If a browser rejects the constraints the engine falls back to default audio.

## 2. Pitch detection: McLeod Pitch Method

`src/lib/audio/pitch.ts`

| Parameter | Value | Why |
|---|---|---|
| Window | 2048 samples (43 ms at 48 kHz) | Holds 3.5 periods of low E (82.4 Hz); 3 periods of Drop D |
| NSDF | FFT autocorrelation, zero-padded to 4096 | O(N log N); about 0.2 ms per frame on a laptop |
| Range | 65–900 Hz | Drop D low string to high E fret 17 |
| Key-maximum cutoff k | 0.93 | Picks the true period rather than a strong second harmonic |
| Minimum clarity | 0.6 detector, 0.8 for scoring, 0.85 for the tuner | Rejects noise and transients |
| Interpolation | Parabolic | Sub-sample period, typically < 1 cent error |

MPM measures periodicity, so it still finds the fundamental when a small phone microphone barely picks it up (tested with a missing fundamental on low E).

## 3. Note events and anti-repeat scoring

`src/lib/audio/tracker.ts`

1. **Gate.** `gate = max(noiseFloor × (1.6 + (1 − sensitivity) × 5), 0.0015)`. The noise floor is the 90th percentile RMS from a 2-second quiet-room measurement.
2. **Onset.** Sound starting from below the gate, or level rising by × 1.7 compared with 45 ms earlier (a new pick on a ringing string). 90 ms refractory period.
3. **Confirmation.** After an onset, three consecutive frames within 0.35 semitones and clarity ≥ 0.8 confirm the note. The event carries the onset time, not the confirmation time, so timing is measured from the pick.
4. **Anti-repeat.** Each onset produces at most one `attack` event. A note held for ten seconds scores once; the player must pick again to score again. Repeated notes (A–A–A) are counted correctly because each pick is a new onset.
5. **Legato.** If the pitch moves to a new stable note without a new pick (slide, hammer-on), one `legato` event is reported. Wait for Me accepts a correct legato note but never counts a wrong one as a mistake.
6. **Timeout.** An onset that does not settle on a pitch within 450 ms (a thump or a click) is dropped.

## 4. Telling the player apart from the app

- Pitched app audio (demo playback, tap-to-hear, reference tones) **suppresses scoring** while it rings plus 200 ms. The level meter keeps working.
- The metronome click is filtered noise, so it never forms a stable pitch.
- Reward sounds are pitched above 900 Hz, outside the detector's range.
- With **headphones on** (setting), nothing is suppressed and Play Along can add guide notes.
- Echo cancellation would also remove the guitar, so it stays off. Headphones are the reliable separation method.

**Headphone advice:** wired earbuds or headphones are best. Bluetooth adds 150–300 ms of output delay; if used, re-run the timing check.

## 5. Calibration

| Step | What it measures | Used for |
|---|---|---|
| Background noise | 90th percentile room level over 2 s | Gate |
| Sensitivity | User preference 0–100% | Gate multiplier |
| Timing check | 4 count-in clicks then 8 clicks at 90 BPM; median of (detected pick − click) | Play Along subtracts this from every note time |

The timing offset includes speaker delay, microphone delay, detection delay and the player's own tendency to rush or drag. It is accepted only with ≥ 5 matched picks and a spread ≤ 80 ms. It can also be adjusted by hand.

## 6. Scoring rules

**Wait for Me:** the riff waits for the expected note. Accuracy = notes correct on the first attempt ÷ notes detected by microphone. Stars: ≥ 95% → 3, ≥ 80% → 2, finished → 1. Self-checked notes (no microphone) are excluded from accuracy and never counted as errors.

**Play Along:** timing windows ±50 ms perfect, ±100 great, ±160 good, ±230 outer. Points 100 / 70 / 40, combo multiplier +1 per 8 hits in a row up to × 4. Stars need accuracy ≥ 95% and timing score ≥ 0.75 for 3, ≥ 80% for 2, ≥ 50% for 1. Advice: below 60% accuracy suggests −10 BPM; 90% or more suggests +10 BPM.

**Octaves:** by default a note one octave away counts, because small microphones often report a low string an octave out. "Strict octave" in Sound check turns this off.

## 7. Chords: what is and is not supported

Monophonic pitch detection cannot reliably identify a full chord, and **no pitch method can tell which physical string produced a note when two strings sound the same pitch.** Phase 1 makes no claim to recognise chords.

Planned approach:

**Implemented in version 0.5:**

- **String by string:** every sounding string of the shape is picked alone and checked with the normal note detector. Reliable, and it tells him exactly which string is buzzing or muted.
- **Strum check (beta):** 220 ms after a strum onset, 8192 samples (≈170 ms) are taken from a second analyser, Hann-windowed, FFT'd and folded into 12 pitch classes (70–1400 Hz). The result is compared, by Pearson correlation, with the profile each known shape should make (its notes plus decaying harmonics). It passes if the target correlates ≥ 0.70 and no other candidate chord is more than 0.03 better. In a lesson about two chords only those two are candidates.
- On simulated strums all 8 shapes are recognised, wrong chords and E vs Em are rejected, and a strum with one missed string still passes. Real guitars are untested; self-check is offered after three tries.
- Chord-change practice records the average time between successful strums per chord sequence.

| Phase | Method | Notes |
|---|---|---|
| 2 ✅ | Chord exercises as **individual string checks** (play each string of the shape one at a time) plus **guided strumming** with strum-onset timing and **self-assessment** | Reliable with today's engine |
| 3 ✅ (beta) | **Chroma template matching:** FFT → 12-bin pitch-class profile → cosine similarity with the target chord's template; accept/reject a known target rather than open-ended recognition | Good for "did you play Em or not" checks on open chords |
| 5 | **Neural polyphonic transcription** in the browser (for example Spotify's Basic Pitch, Apache-2.0, via TensorFlow.js or ONNX Runtime Web) to detect individual notes in a chord and spot muted or missing strings | Model size (~20 MB) and CPU cost on older iPads need testing; offered as an optional download |

## 8. Planned engine improvements

- AudioWorklet capture to replace analyser polling (steadier 5 ms hops, fewer missed onsets on busy devices).
- Spectral-flux onset detection to catch fast repeated picks at higher tempos.
- Per-device profiles (iPad vs phone) for gate and latency.
- Recording-free regression tests using authorised recordings of real guitars.

## 9. iOS and Safari notes

Measures in the engine (version 0.3.1):

- The microphone is opened first, then a fresh AudioContext is created. A context created before the microphone can deliver silence on iPad/iPhone.
- The analyser feeds a silent (gain 0) node connected to the speakers. Safari only processes nodes that lead to the destination; without this the analyser reads zeros. Nothing from the microphone is audible.
- The context is resumed whenever it is suspended or "interrupted" (backgrounding, calls, Siri), on return to the page and on the next tap.
- Watchdog: if a live microphone reads exact digital silence for 2.5 s, the audio graph is rebuilt automatically (up to twice).
- Sound check, Tuner, Player and Riff Runner show a "no sound is reaching RiffQuest" panel with iPad-specific causes (Bluetooth headphones taking over the microphone, another app using it, Safari website permission) and technical details to report.

Still to verify on hardware:

- The AudioContext and microphone start only from a tap; the engine is built for that.
- iOS may ignore the request to disable voice processing on some versions; if detection is weak, raise sensitivity.
- Output can switch to the earpiece on some iPhones while the microphone is open; if demo audio is very quiet on an iPhone, use headphones.
- Element fullscreen is available on iPad but not iPhone; the fullscreen button is hidden where unsupported. Installing to the home screen gives an app-like full screen on both.

## 10. Privacy

Samples exist only in a 2048-sample buffer that is overwritten every 10 ms. Nothing is recorded, stored or transmitted. There is no code path that uploads audio.

## Strum timing (rhythm exercises)

World 4 and Rhythm Hero score *when* you strum, not which notes. The microphone signal is also fed through a 600 Hz low-pass filter into a small analyser. `StrumDetector` (in `tracker.ts`) marks a strum when the low-band level passes the gate after a quiet spell, or rises 30% above the loudest level of the previous 25–120 ms. A 90 ms refractory period stops one strum counting twice, and hysteresis (on at 1.5× the gate, off at 0.5×) stops a ringing chord re-triggering as it decays. The gate is 60% of the note gate, so the Sound check calibration sets it too.

The app's beat ticks are short noise bursts above 5 kHz, so they barely reach the low band and are not mistaken for strums (unit-tested with ticks mixed over strums). The Jam Room and Rhythm Hero only play kick and snare when headphones are switched on in Sound check; through speakers they use hi-hats only.

Strums are matched to the pattern with the Play Along timing windows (perfect 50 ms, great 100 ms, good 160 ms, outer 230 ms) after latency compensation. Detection is a little late on simulated strums (about 40–50 ms, a constant offset); timing calibration in Sound check removes it. An on-screen strum button works without a microphone.

## Techniques

Hammer-ons, pull-offs and slides change pitch without a new pick attack. The tracker reports these as `legato` events, which complete the current note in Wait for Me but never count as mistakes, and count as hits in Play Along. Tab shows `h`, `p`, `/` and `PM` above the note. Palm-muted notes are short and quieter; they are detected as normal notes when they reach the gate.

## Power and barre chords

Power chords (E5, A5, D5, G5) have only two pitch classes. Because they are a subset of the major and minor shapes, the strum check compares a power chord only against other power chords, and open chords only against open and barre chords. Two shapes with the same notes (easy F and full F) are never rivals.

## One pick, one note (version 1.2, from real-guitar feedback)

On a real acoustic one pick was sometimes counted as two notes. Three rules now prevent that:

1. **Pick click.** Each frame carries a brightness value (level of the sample-to-sample change over the last ~20 ms, relative to the level). A pick starts with a short bright click; a ringing note that swells or wobbles does not. A second onset on the note that is already sounding only counts if brightness rose by 1.6× around it.
2. **Fading notes.** A note that has faded stays "sounding" until it is clearly below the gate (70% of it), and a return of the same pitch within 2 seconds only counts if it reaches 2.5× the gate. A real pick is far louder than a flicker at the threshold.
3. **Scoring.** In Wait for Me, hearing the previous note again is ignored rather than marked wrong.

Different notes are unaffected by rules 1 and 2. The cost is that a very soft re-pick of the same note (for example with the thumb) can be missed. All of this is tuned on simulated swells and fades, not on recordings of a real guitar.

## Scoring (version 1.2)

- Timing windows: perfect ±70 ms, great ±120 ms, good ±180 ms, counted up to ±250 ms.
- Wait for Me: 3 stars at 85% first try, or with a single slip on any riff of six notes or more; 2 stars at 60%; finishing always earns 1.
- Play Along: 3 stars at 85% of notes hit with timing 0.55 or better; 2 stars at 65%; 1 star at 40%.
