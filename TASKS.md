# Tasks

## Done (Phase 1)

- [x] Project scaffold: Next.js 15, TypeScript strict, Tailwind tokens, self-hosted fonts, ESLint
- [x] Design system, logo, icons, PWA manifest, animated stage background, reduced-motion support
- [x] Music maths: notes, cents, tunings, fret mapping, real fret spacing
- [x] MPM pitch detector with FFT NSDF
- [x] NoteTracker: gate, onsets, confirmation, anti-repeat, legato, suppression
- [x] Karplus-Strong synth with all-pass fine tuning
- [x] AudioEngine: mic constraints, permission states, polling, playback, clicks, reward sounds, noise measurement
- [x] Look-ahead scheduler, latency calibration
- [x] Fretboard component (15 frets, fingers, left-handed, tap to hear, states)
- [x] Tab and highway views driven by a shared playhead
- [x] Player: Wait for Me, Play Along (count-in, click track, guide notes on headphones), Practice; sections; tempo; feedback; results
- [x] Tuner page, Sound check page, Home page
- [x] Riff schema v1 + four riffs
- [x] Device-local settings and progress
- [x] Security headers, health endpoint
- [x] 74 unit tests, 8 browser tests with simulated microphone
- [x] Dockerfile, Compose, Caddy site block, deploy script, docs

## Done (Christmas build, part 1)

- [x] Game music pack: Korobeiniki and Mountain King (public domain), Coin Collector and Castle Escape (original); tags and library filters
- [x] Progression: levels and titles, streaks, daily goal, daily challenge, 16 achievements, finishes and badges (93 unit tests)
- [x] Gift reveal, onboarding, dashboard, collection, Dad Mode with PIN
- [x] Christmas-morning browser test

## Done (version 0.2)

- [x] Removed the Christmas gift reveal and message
- [x] World 1: 10 lessons + boss, world map, lesson runner (info, quiz, checklist, tap, play, tuner, exercise), lesson results in the player
- [x] Server saving: PostgreSQL + Drizzle, players API with optimistic concurrency, offline-first sync and merge, "Who's playing?", switch player, nightly backups
- [x] 104 unit tests, 10 browser tests (incl. save and restore on a second device)

## Done (version 0.3)

- [x] Riff Runner: seeded riff-like round generator, canvas 3D highway, play and practice modes, bests, XP, 2 achievements, arcade hub
- [x] World 2: 5 lessons, Two-String Shuffle, Spider Walk, Pick Up Pace, Alley Cat; world unlocks after the previous boss
- [x] 112 unit tests, 12 browser tests

## Done (version 0.4)

- [x] Riff editor: custom_riffs table and API, editor operations with tests, visual editor, library page, publish, test, import/export JSON, "From Dad" filter, Dad's challenges can use custom riffs
- [x] World 2 complete: Fret jumps, Timing test, Boss: Thunder Train; riffs Fret Hopper and Thunder Train; "Riff Rookie" trophy
- [x] 119 unit tests, 13 browser tests

## Done (version 0.5)

- [x] Reset progress with a sync epoch (a reset beats older copies on every device)
- [x] Chord shapes, chord diagrams, string-by-string check, strum check (pitch-class profile), chord changes with timing
- [x] World 3 "The Chord Hero": 10 lessons + Campfire boss; Chord lab page; "Chord Hero" trophy
- [x] 135 unit tests, 15 browser tests

## Done (version 1.0)

- [x] Strum detector on a low-passed band, high beat ticks it can't hear, synth drums, bass and amps in the audio engine
- [x] Strumming patterns, rhythm rounds, `rhythm` lesson step with strum lane and on-screen strum button
- [x] World 4 "The Rhythm Machine" (8 lessons, Drum-Off boss), World 5 "The Rockstar" (9 lessons, Rock Anthem boss), World 6 "The Guitar Legend" (8 lessons, Legend of the Neck boss)
- [x] Chords: D minor, full F barre, E5, A5, D5, G5; diagrams with barres and higher positions; chord rivals grouped by kind
- [x] Riff techniques (h, p, slide, PM) in the schema and tab; 11 new riffs incl. Greensleeves in 3/4
- [x] Arcade: GameShell, String Defender, Fret Finder, Echo Challenge, Chord Rush, Rhythm Hero
- [x] Jam Room with co-op view; Dad vs Me; concerts at six venues; Riff Maker and "My riffs"
- [x] Daily plan with spaced review, weekly challenges, Dad insights, Studio (amps and stages), 6 more achievements
- [x] Offline service worker; optional AI coach (off by default)
- [x] 172 unit tests, 27 browser tests

## Done (version 1.1)

- [x] Family sign-in page with a year-long device cookie, attempt limits, sign-out in Dad Mode (off until `FAMILY_PASSCODE` is set)
- [x] Action bar pinned to the bottom: lessons (Back, Next, Start), riff player (Start, Listen first, Stop), games (Start or Turn on the microphone); strum drill Start moved above the lane
- [x] Main navigation (Home, Learn, Riffs, Arcade, More); Riffs, More and Fret explorer screens; shorter home screen led by today's plan
- [x] 178 unit tests, 28 browser tests

## Done (version 1.2, first real-guitar feedback)

- [x] One pick counted as two notes: pick-click (brightness) check for re-onsets of the sounding note, gate hysteresis, faded-note flicker guard, echo of the previous note ignored in Wait for Me
- [x] Scoring eased: wider timing windows, three stars allow a slip
- [x] 184 unit tests

## Next

- [ ] Run docs/REAL_GUITAR_TEST.md on iPad, phone and laptop; record results in this file
- [ ] Tune note gate, onset ratio, strum gate and chord thresholds from real-guitar results
- [ ] Per-user accounts (parent password, child PIN), if wanted
- [ ] MusicXML import for arrangements Dad is allowed to use

## Real-guitar test log

| Date | Device / browser | Guitar | Result | Changes made |
|---|---|---|---|---|
| 21 Dec 2026 | Conor and Eoin, device not recorded | Acoustic | One note sometimes counted as two in riffs; star scoring too strict on simple riffs | Version 1.2: pick-click check, fade guard, eased scoring |
| | | | | |
