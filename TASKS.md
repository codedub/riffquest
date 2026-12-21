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

## Next

- [ ] Run docs/REAL_GUITAR_TEST.md on iPad, phone and laptop; record results in this file
- [ ] Tune gate, onset ratio and stability frames from real-guitar results
- [x] Deployment target: riffquest.craicfactory.com on the craicfactory.com VPS, behind Craic Factory's Caddy via the shared `edge` network
- [ ] Merge `caddy-extra-sites` in craic-factory, add DNS record, install on the VPS (DEPLOYMENT.md)
- [ ] First Docker image build on the VPS (not possible in the dev sandbox)
- [ ] Phase 2 step 1: PostgreSQL, Prisma schema, auth, roles

## Real-guitar test log

| Date | Device / browser | Guitar | Result | Changes made |
|---|---|---|---|---|
| | | | | |
