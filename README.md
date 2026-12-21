# RiffQuest

A gamified guitar learning web app that listens to a real acoustic guitar through the device microphone, shows what to play on an animated fretboard, tab and note highway, and scores the result.

Built as a private family project. No adverts, no tracking, no purchases, no public profiles. Microphone audio is analysed on the device and never recorded, stored or uploaded.

## Current status: Phase 1 complete, Christmas build (Phase 2) in progress

| Area | Status |
|---|---|
| Microphone access, permission handling, level meter | Done |
| Live pitch detection (McLeod Pitch Method) with onset detection and anti-repeat scoring | Done |
| Background noise calibration, sensitivity, timing (latency) calibration | Done |
| Guitar tuner (auto and manual string, Standard and Drop D, reference tones, child guidance) | Done |
| Interactive six-string fretboard (15 frets, finger numbers, left-handed, tap to hear) | Done |
| Tab, scrolling note highway and combined views | Done |
| Karplus-Strong guitar synthesis for demos and tap-to-hear | Done |
| Wait for Me, Play Along and Practice modes, section looping, adjustable tempo | Done |
| Scoring, stars, XP and tempo advice; progress saved on the device | Done |
| Eight playable riffs: five original, three public domain (incl. a game music pack: Korobeiniki, Mountain King, Coin Collector, Castle Escape) | Done |
| No-microphone fallback ("I played it") | Done |
| Docker image, Compose file, Caddy site block, deploy script, health check | Written; image not built in the dev sandbox (see Testing) |
| Christmas gift reveal with Dad's message, onboarding (name, badge, guitar, hand, skills, goal, genres) | Done |
| Levels and career titles, XP, streaks, daily goal, daily challenge, 16 achievements, trophy cabinet, guitar finishes and badges | Done |
| Dad Mode (PIN): welcome message, "Wrap it up", Dad's challenge with real-world reward, home-screen note, progress, export | Done (device-local) |
| Server accounts and sync, World 1 lessons, arcade, riff editor | Next (see ROADMAP.md) |

## Quick start

Requires Node.js 20 or later.

```bash
npm ci
npm run dev                # http://localhost:3000 (microphone works on localhost)
```

### Testing on an iPad or phone on your home network

Browsers only allow the microphone on HTTPS pages (or localhost). Next.js can create a self-signed certificate for you:

```bash
npm run dev:https          # https://<your-computer-ip>:3000
```

Open that address on the iPad, accept the certificate warning, then allow the microphone. For daily use it runs at https://riffquest.craicfactory.com (DEPLOYMENT.md).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `npm run dev:https` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright, Chrome with a simulated microphone) |
| `npm run typecheck` / `npm run lint` | Static checks |

## Testing: what has and has not been proven

**Simulated tests (automated, all passing)**

- 93 unit tests: note and frequency maths, string and fret mapping, pitch detection on generated sine, harmonic, noisy, missing-fundamental and Karplus-Strong plucked-string signals at 44.1 and 48 kHz, onset and anti-repeat logic, scoring, XP, tempo advice, lesson schema, timeline, tuner guidance, latency calibration and the scheduler.
- 9 browser tests in headless Chrome, including the full Christmas-morning journey (Dad wraps the gift, the gift opens, onboarding, tailored dashboard, Dad's challenge). Chrome's fake microphone plays a generated WAV of synthesised guitar plucks, so the full chain (getUserMedia → Web Audio → detector → scoring → UI) runs in a real browser. One test completes a whole riff in Wait for Me from the "microphone" alone.

**Not yet tested**

- A physical guitar through a real microphone. Synthesised plucks are cleaner than a real acoustic in a real room, so real-world accuracy is unknown until you run the procedure in [docs/REAL_GUITAR_TEST.md](docs/REAL_GUITAR_TEST.md).
- iPad and iPhone Safari on real hardware.
- The Docker image build (the sandbox could not reach Docker Hub). The standalone Node server that the image runs was built and checked.

## Project structure

```
src/
  app/                 Routes: / (home), /play/[id], /tuner, /setup, /api/health, manifest
  components/          Fretboard, NoteViews (tab + highway), Tuner, SoundCheck, Player, UI kit
  content/riffs/       Riff JSON files (schema v1), separate from code
  lib/audio/           pitch.ts (MPM), tracker.ts (onsets), synth.ts, engine.ts, scheduler.ts, calibration.ts
  lib/music/           notes.ts, guitar.ts (tunings, fret maths), tuner.ts, describe.ts
  lib/lesson/          schema.ts (zod), timeline.ts
  lib/game/            scoring.ts (Wait / Play Along sessions), playhead.ts
  lib/store/           local.ts (device storage for settings and progress)
tests/unit/            Vitest
tests/e2e/             Playwright + generated audio fixtures
scripts/               gen-fake-audio.mts (synthesised test audio), deploy.sh (server update)
deploy/                Caddy site block for the craicfactory.com VPS
```

## Documents

- [ARCHITECTURE.md](ARCHITECTURE.md): architecture, stack decisions, design system, data model
- [AUDIO_ENGINE.md](AUDIO_ENGINE.md): pitch detection, scoring rules, calibration, chord roadmap
- [LESSON_SCHEMA.md](LESSON_SCHEMA.md): riff and exercise JSON format
- [ROADMAP.md](ROADMAP.md) and [TASKS.md](TASKS.md): plan and progress
- [DEPLOYMENT.md](DEPLOYMENT.md): VPS deployment, HTTPS, backups
- [docs/REAL_GUITAR_TEST.md](docs/REAL_GUITAR_TEST.md): 15-minute test with your own guitar

## Content and licensing

All bundled riffs are original RiffQuest compositions or public-domain melodies with original arrangements. Commercial songs (the wishlist in ROADMAP.md) will only be added as arrangements you are authorised to use, through the Phase 2 admin editor. No tablature, lyrics, recordings or backing tracks are scraped or redistributed.
