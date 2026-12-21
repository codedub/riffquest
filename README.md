# RiffQuest

A gamified guitar learning web app that listens to a real acoustic guitar through the device microphone, shows what to play on an animated fretboard, tab and note highway, and scores the result.

Built as a private family project. No adverts, no tracking, no purchases, no public profiles. Microphone audio is analysed on the device and never recorded, stored or uploaded.

## Current status: version 1.1

Everything in the original brief is built, apart from the items listed under "Not built" below.

| Area | What's there |
|---|---|
| Audio | Microphone with permission handling and diagnostics (incl. iPad Safari fixes), McLeod pitch detection, onset and anti-repeat scoring, legato (hammer-on, pull-off, slide) detection, strum timing detection on a low-frequency band, chord recognition (pitch-class profiles), noise and latency calibration, Karplus-Strong guitar sound, four virtual amps |
| Tools | Tuner (Standard and Drop D), sound check, fret explorer, chord lab (14 chords: open, minor, easy F, full F barre, four power chords) |
| Lessons | Six worlds on a world map, 55 lessons, six bosses: Bedroom Guitarist, Riff Rookie, Chord Hero, Rhythm Machine (strumming patterns), Rockstar (power chords, palm muting, hammer-ons, pull-offs, slides, pentatonic, first solo), Guitar Legend (fingerpicking, F barre, Greensleeves, improvising, writing a riff) |
| Riffs | 25 built-in riffs: original RiffQuest music and public-domain tunes, with technique marks (h, p, /, PM) and 3/4 time |
| Practice modes | Wait for Me, Play Along, Practice (sections, loops, tempo), demo playback, strumming drills with count-in |
| Arcade | Riff Runner, String Defender, Fret Finder, Echo Challenge, Chord Rush, Rhythm Hero; three levels each, practice mode, personal bests |
| Play together | Jam Room (rock, pop, blues, acoustic backing band in four keys, tap tempo, count-in, volume mix, scale on the fretboard), co-op view (Dad strums the chords, Eoin improvises), Dad vs Me duels, virtual concerts at six venues |
| Create | Riff Maker for Eoin (tap notes, listen, save to "My riffs"), Dad's riff editor (sections, repeats, fingers, JSON import and export) |
| Progress | XP, levels and career titles, streaks, daily goal, daily plan with spaced review, daily and weekly challenges, Dad's challenge, 28 achievements, finishes, badges, amps and stage backdrops (Studio) |
| Dad Mode | PIN, challenge and reward, home note, insights (accuracy trend, techniques needing attention), progress tables, unlock all lessons, reset progress, export, switch player, optional AI coach switch |
| Saving | Offline-first: device copy, PostgreSQL on the VPS, lossless merge across devices, nightly backups; app works offline once visited (service worker; the API is never cached) |
| Sign-in | Family passcode page, remembered per device for a year (off until `FAMILY_PASSCODE` is set; replaces the proxy password pop-up) |
| Navigation | Five main screens (Home, Learn, Riffs, Arcade, More) with a top bar on tablets and bottom tabs on phones; Start, Next and Stop pinned to the bottom of lessons, riffs, drills and games |
| Optional AI coach | Off by default. Needs a server setting and an API key, then Dad's switch. Sends only practice numbers. One short tip a day |

**Not built:** per-user accounts with passwords (the family password at the proxy protects the site; Dad's PIN is per device), MusicXML import, alternative tunings beyond Drop D, recording or uploading audio (deliberately never).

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

- 178 unit tests: note and frequency maths, string and fret mapping, pitch detection on generated sine, harmonic, noisy, missing-fundamental and Karplus-Strong plucked-string signals at 44.1 and 48 kHz, onset and anti-repeat logic, scoring, XP, tempo advice, lesson schema, timeline, tuner guidance, latency calibration, the scheduler, progression, lesson content, state merging, player storage (on embedded PostgreSQL) the Riff Runner round generator, riff editor operations, custom riff storage, chord shapes and strum recognition on simulated strums (all 8 chords recognised; wrong chords and E vs Em rejected; one missed string tolerated), reset-wins merging, strum detection on simulated strums (including ignoring the app's own beat ticks), strumming patterns and rhythm scoring, power, minor and barre chord recognition, every Arcade game's rules, Jam Room progressions, bass lines, scales and tap tempo, Dad vs Me and concert scoring, weekly challenges, spaced review, the daily plan, Dad insights, sync of the new progress fields, and the AI coach staying off and refusing personal data.
- 28 browser tests in headless Chrome against a server with an embedded database, including: first setup, finishing a lesson, saving to the server and restoring the player on a second device; Dad Mode PIN, challenge and switching player; a Riff Runner practice round and a full scored round; writing a riff in the editor, publishing it and playing it from the library; a chord lesson and chord changes; reset progress surviving a server sync; the daily plan and weekly challenge; a World 4 strumming drill to a timing result; World 5 and 6 content; each new Arcade game starting and stopping; a full Rhythm Hero round; the Jam Room band, tap tempo and co-op view; writing and saving a riff in Riff Maker; Studio, concerts and Dad vs Me; the offline service worker; main actions staying on screen at iPad and phone sizes. The family sign-in is unit-tested and was checked by hand against the production server build (redirects, wrong and right passcode, cookie, lock-out after 8 wrong tries, forged cookie refused). Chrome's fake microphone plays a generated WAV of synthesised guitar plucks, so the full chain (getUserMedia → Web Audio → detector → scoring → UI) runs in a real browser. One test completes a whole riff in Wait for Me from the "microphone" alone.

**Not yet tested**

- A physical guitar through a real microphone. Synthesised plucks are cleaner than a real acoustic in a real room, so real-world accuracy is unknown until you run the procedure in [docs/REAL_GUITAR_TEST.md](docs/REAL_GUITAR_TEST.md).
- iPad and iPhone Safari on real hardware (microphone now confirmed working on Conor's iPad).
- Strum timing on a real guitar (World 4, Rhythm Hero). Tuned on synthesised strums; the on-screen strum button works without the microphone.
- Hammer-ons, pull-offs and slides on a real guitar. The detector reports pitch changes without a new pick attack, but quiet legato notes may be missed; Wait for Me then needs the note picked.
- Power chords and the F barre in the strum check on a real guitar.
- The AI coach against the live API (only the "switched off" paths are tested; turning it on costs money per tip).
- The strum check on a real acoustic guitar. It is tuned on synthesised strums only; real strings, room sound and phone microphones will lower the scores. Self-check stays available.
- The Docker image build (the sandbox could not reach Docker Hub). The standalone Node server that the image runs was built and checked against an embedded database.
- The production PostgreSQL driver path (`postgres://`). Tests used the same schema and queries on embedded PostgreSQL (PGlite); the first real run is the VPS deployment.

## Project structure

```
src/
  app/                 Routes: home, learn, play, tuner, setup, chords, arcade/*, jam, concert, duel, riff-maker, studio, dad, api/*
  components/          Fretboard, NoteViews (tab + highway), Tuner, SoundCheck, Player, UI kit
  content/riffs/       Riff JSON files (schema v1), separate from code
  lib/audio/           pitch.ts (MPM), tracker.ts (onsets), synth.ts, engine.ts, scheduler.ts, calibration.ts
  lib/music/           notes.ts, guitar.ts (tunings, fret maths), tuner.ts, describe.ts
  lib/lesson/          schema.ts (zod), timeline.ts
  lib/game/            scoring, progression, rhythm (strum patterns), games (Arcade rules), plan (daily plan, review, weekly, insights), stage (duels, concerts)
  components/arcade/   GameShell and the six games; components/rhythm, jam, stage: drills, Jam Room, duels, concerts
  lib/store/           local.ts (device copy of settings and progress)
  lib/sync/            client.ts (offline-first sync), merge.ts (lossless merge)
  content/lessons/     World JSON (lesson schema v1)
  server/              db.ts (Postgres or PGlite + migrations), players.ts, riffs.ts, coach.ts (optional), guard.ts
public/sw.js           Offline cache (pages and app files; never the API)
drizzle/               SQL migrations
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
