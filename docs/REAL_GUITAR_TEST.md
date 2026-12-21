# Real guitar test (about 15 minutes)

This is the first test of RiffQuest with a physical guitar. The automated tests used synthesised guitar sounds only. Record results in the table at the end of TASKS.md.

## Setup

1. Run the app with HTTPS so the microphone works: on the VPS behind HTTPS, or `npm run dev:https` on a laptop on the same Wi-Fi as the iPad.
2. Quiet room, guitar tuned with a trusted tuner, device on a table 30–60 cm from the sound hole.
3. Test on the iPad first, then a phone, then a laptop.

## 1. Sound check (`/setup`), 3 minutes

| Check | Pass if |
|---|---|
| Turn on the microphone | Prompt appears; level meter moves when you speak |
| Measure background noise | Completes; result says quiet or a little noise |
| Play each open string once | All six tiles turn green |
| Hold one note for 5 seconds | "Last note" does not change and the pick light flashes once |
| Timing check | "Done" with an offset (typically 60–200 ms) |

If a string will not light up, try sensitivity 70% and move the device closer. Note which string and the device.

## 2. Tuner (`/tuner`), 3 minutes

| Check | Pass if |
|---|---|
| Play each in-tune string | Correct letter, green needle, "In tune!" within ±5 cents |
| Compare with your trusted tuner | Readings agree within about 3 cents |
| Detune the low E slightly flat | Needle moves left, "Tighten" guidance appears; tick returns once re-tuned |
| Tap "Hear E" | Reference tone plays and the needle does not react to it |
| Switch to Drop D | Low string target becomes D |

## 3. Wait for Me (`/play/robot-stomp`), 4 minutes

| Check | Pass if |
|---|---|
| Play the riff slowly and cleanly | Every note advances on the first pick; 3 stars |
| Play one deliberate wrong fret | Orange advice ("2 frets too high…") and an orange marker; no advance |
| Pick the open A three times quickly | Each pick counts once; never double-counts |
| Let a note ring while the next one is expected | Nothing advances until you pick again |
| Tap a fret on screen while playing | The app's own note is not scored |

## 4. Play Along (`/play/robot-stomp`, Play along), 3 minutes

| Check | Pass if |
|---|---|
| 60 BPM, click track on | Count-in shows 4-3-2-1; notes judged mostly Perfect or Great |
| Deliberately play late on a few notes | Feedback says "a little late" |
| Finish | Results show accuracy, timing (± ms) and tempo advice |

If most notes are "late" or "early" by the same amount, adjust Timing in Sound check by that amount.

## 5. Version 1.0 checks, 10 minutes

| Check | Where | Pass if |
|---|---|---|
| Strum timing | `/learn/w4-feel-the-beat`, last step, 70 BPM | Strumming Em on each tick gives mostly Perfect or Great; ticks alone (not strumming) add no strums |
| Extra strums | Same drill | Talking or tapping the guitar body is not counted as a strum (note any false strums) |
| Hammer-on | `/play/hammer-time`, Wait for Me | The hammered note completes without picking it (note how hard you had to hammer) |
| Slide | `/play/slide-rider` | Sliding from fret 2 to 4 completes the second note |
| Power chord | `/chords` → E5 → Strum check | E5 passes; a full E major strum doesn't pass as A5 |
| Barre F | `/chords` → F → String by string | Each string is heard when it rings clearly |
| Fret Finder | `/arcade/fret-finder`, Low E | Correct notes are accepted the first time |
| Jam Room | `/jam` | Band is in time; with headphones on, played notes light up on the scale |

## 6. Also note

- Any note that was heard as the wrong octave (only matters if Strict octave is on)
- Any false notes from talking, tapping or the metronome
- Whether demo audio is loud enough on each device
- Battery or heat after 10 minutes of play on the iPad
