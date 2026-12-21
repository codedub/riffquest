# Roadmap

Status key: ✅ done · 🔶 in progress · ⬜ planned

## Phase 1: Technical proof of concept ✅ (21 December 2026)

Goal: prove that a real acoustic guitar can control the app in a browser.

- ✅ Microphone access, permission states, level meter
- ✅ McLeod pitch detection, onset detection, anti-repeat, legato events
- ✅ Noise calibration, sensitivity, timing calibration, headphone mode
- ✅ Tuner (auto/manual, Standard/Drop D, reference tones, child guidance, tuned checklist)
- ✅ Interactive fretboard, tab, highway, combined view, left-handed, note names
- ✅ Guitar synthesis for demos and tap-to-hear
- ✅ Wait for Me, Play Along, Practice; section looping; tempo; scoring, stars, XP
- ✅ Four riffs: String Roll Call, Robot Stomp, Neon Run (original), Ode to Joy (public domain)
- ✅ Manual fallback without microphone
- ✅ Unit and browser tests (simulated audio)
- ✅ Docker, Compose, proxy examples, health check
- ⬜ **Real guitar validation on iPad, phone and laptop** (docs/REAL_GUITAR_TEST.md) ← gate for Phase 2 detection tuning

## Phase 2: Christmas MVP 🔶

Target: usable gift build. Recommended order, so a useful version exists at every step:

1. ✅ Onboarding: nickname, badge, guitar type and finish, handedness, what he can already play (skip-ahead), daily goal, genres, sound check
2. ✅ Christmas gift reveal with Dad's message on first launch (set in Dad Mode, "Wrap it up")
3. ✅ Home dashboard: level, XP bar, streak, today's goal ring, totals, Start playing, daily challenge, Dad's challenge, Dad's note, latest trophies, riff filters
4. ✅ Game music pack (Korobeiniki, Mountain King, Coin Collector, Castle Escape)
4a. ⬜ Server foundations: PostgreSQL + Drizzle or Prisma, migrations, parent/child roles, PIN sign-in for the child, password for the parent, rate limiting, nightly backup, sync of the device-local progress
5. World 1 (10 lessons) and the first 5 of World 2: 15 complete lessons with objective, demo, exercise, feedback, stars, harder challenge
6. 10 playable riffs (original and public domain)
7. ✅ XP, levels (career titles), 16 achievements, trophy cabinet, unlockable guitar finishes and badges
8. Riff Runner arcade game (note highway, multiplier, difficulty levels, personal bests)
9. ✅ Basic parent dashboard (Dad Mode, device-local): practice history, per-riff bests, recent runs, set challenge with reward, home-screen note, goal, welcome text, export JSON
10. Custom riff editor (visual, no code), preview, listen, test microphone scoring, publish to child's library, JSON import/export
11. Service worker: offline practice of downloaded content, sync when back online
12. Docker deployment to the confirmed subdomain

## Phase 3: Full learning platform ⬜

Complete Worlds 1–6 curriculum; chord exercises (string checks, guided strumming, self-assessment, then chroma matching); rules-based adaptive learning and spaced repetition; personalised daily plan (tune, warm-up, new skill, favourite riff, arcade); advanced progress charts; full parent dashboard; Dad vs Me (same riff, compare accuracy, timing and chord-change speed, turn-based on one device) and co-op mode (Dad chords, child melody).

## Phase 4: Gaming and immersion ⬜

String Defender, Chord Rush, Fret Finder, Echo Challenge, Rhythm Hero, Boss Battles; virtual guitar collection (single-cut, double-cut, acoustic, V-style, modern metal, finishes, amps); upgradeable bedroom-to-studio space; virtual concerts and venues; Jam Room (metronome, tap tempo, drum machine, rock/pop/blues/acoustic patterns, count-in, looping progressions, key and scale suggestions, mixer).

## Phase 5: Advanced features ⬜

Neural polyphonic chord recognition (optional download); optional AI coach (off by default, parent controls, minimal data); additional instruments; expanded content; MusicXML import.

## Song wishlist by realistic learning difficulty

Only to be added as arrangements Conor is authorised to use (admin editor, `licence: "user-authorised"`). Nothing is scraped or redistributed.

| Stage | Song | Why it sits here | Notes |
|---|---|---|---|
| 1. One-string riffs | Seven Nation Army (The White Stripes) | Already known; one string | Recorded with an octave pedal; sounds right on one string |
| | Smoke on the Water (Deep Purple) | Single-note version first | Later as two-note power-chord version |
| | Iron Man (Black Sabbath) | Slow, single-note main riff | |
| | Another One Bites the Dust (Queen) | Bass line works on the low strings | |
| | We Will Rock You (Queen) | Stomp-stomp-clap rhythm and simple chords | Solo is a later goal |
| 2. Riffs across strings | Sunshine of Your Love (Cream) | Repeating riff across two to three strings | |
| | Come As You Are (Nirvana) | Low-string riff, steady eighths | Recording is tuned down; playable in standard |
| 3. Beginner chords | Zombie (The Cranberries) | Em, C, G, D at a steady tempo | |
| | Wonderwall (Oasis) | Four easy shapes, strumming pattern | Capo 2 |
| 4. Power chords and palm muting | Back in Black (AC/DC) | Riff with open chords and fills | |
| | Basket Case (Green Day) | Fast power chords | Recording is tuned down half a step |
| | Boulevard of Broken Dreams (Green Day) | Power chords, moderate tempo | |
| | Enter Sandman (Metallica) | Riff with palm muting | |
| | Californication (Red Hot Chili Peppers) | Arpeggio riff plus chords | |
| 5. Advanced goals | Sweet Child O' Mine (Guns N' Roses) | String-skipping intro | Tuned down half a step |
| | Thunderstruck (AC/DC) | Fast pull-off legato | |
| | Nothing Else Matters (Metallica) | Fingerpicking intro | |
| | Toxicity (System of a Down) | Fast riffs in Drop C | Needs Drop C tuning option |
