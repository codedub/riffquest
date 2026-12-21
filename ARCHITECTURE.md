# Architecture

## 1. Summary

RiffQuest is a self-hosted Next.js application. All audio work happens in the browser; the server only serves the app and, from Phase 2, stores accounts, progress and content in PostgreSQL. This keeps the VPS load close to zero and means microphone audio never leaves the device.

```
 Device (iPad / phone / laptop browser)                       VPS (Ubuntu, Docker)
 ┌──────────────────────────────────────────────┐            ┌───────────────────────────┐
 │ React UI (Next.js App Router)                │   HTTPS    │ Caddy (craic-factory, TLS)│
 │  Fretboard · Tab · Highway · Tuner · Player  │ ◄────────► │   └─ riffquest container  │
 │                                              │            │        Next.js server     │
 │ Audio engine (Web Audio API)                 │            │        /api/health        │
 │  mic → Analyser → MPM pitch → NoteTracker    │            │        /api/* (Phase 2)   │
 │  synth / metronome → speakers                │            │   └─ postgres (Phase 2)   │
 │                                              │            │   └─ nightly pg_dump      │
 │ Local store (settings, progress, offline)    │            └───────────────────────────┘
 └──────────────────────────────────────────────┘
```

## 2. Technology decisions

| Brief preference | Decision | Reason |
|---|---|---|
| Next.js, TypeScript, React | Next.js 15 App Router, React 19, TypeScript strict | As requested. Static pages for the riff player; API routes for Phase 2. |
| Tailwind CSS | Tailwind 3.4 with a custom token set | Stable; tokens below. |
| Framer Motion | Used for results, count-in and feedback transitions only | Fretboard and highway animation is done in SVG/CSS for performance. |
| Web Audio API | Used directly | Full control of mic constraints, scheduling and analysis. |
| AudioWorklet | Deferred to Phase 2 | Phase 1 polls an `AnalyserNode` every 10 ms, which proved accurate in tests and is simpler to debug on iOS. A worklet capture path is planned to reduce jitter (AUDIO_ENGINE.md §8). |
| Tone.js | Not used | Native Web Audio plus a 40-line look-ahead scheduler covers metronome, count-in and note playback. Saves ~150 KB. Revisit for the Jam Room drum machine in Phase 4. |
| Pitch library | Own McLeod Pitch Method implementation (FFT-based NSDF) | Small, dependency-free, testable in Node, and tuned for the guitar range. |
| Canvas / PixiJS | SVG for Phase 1 views; PixiJS considered for Phase 4 arcade | SVG is crisp, accessible and fast enough for riff-length note counts. |
| PostgreSQL + Prisma | Phase 2 | Phase 1 has no server-side data. |
| Docker, Compose, Caddy, HTTPS | Provided | Single container in Phase 1 behind the existing Craic Factory Caddy on the craicfactory.com VPS (DEPLOYMENT.md). |
| PWA | Manifest and icons in Phase 1; service worker and offline sync in Phase 2 | A service worker is only worth adding once there is content and progress to cache and sync. |

Fonts are self-hosted from npm (`@fontsource-variable/saira`, `@fontsource-variable/manrope`), so the app makes no third-party requests and the CSP can stay at `'self'`.

## 3. Modules

| Module | Responsibility | Pure / testable in Node |
|---|---|---|
| `lib/music/notes.ts` | MIDI ↔ frequency, cents, note names, octave-forgiving matching | Yes |
| `lib/music/guitar.ts` | Tunings, string numbering (1 = high e), fret ↔ note, real fret spacing | Yes |
| `lib/music/tuner.ts` | Nearest string, guidance text, median smoothing | Yes |
| `lib/audio/pitch.ts` | McLeod Pitch Method detector | Yes |
| `lib/audio/tracker.ts` | Onsets, stable-pitch confirmation, anti-repeat, legato | Yes |
| `lib/audio/synth.ts` | Karplus-Strong plucked string with fractional-delay tuning | Yes |
| `lib/audio/offline.ts` | Runs detector + tracker over a buffer (tests, fixtures) | Yes |
| `lib/audio/calibration.ts` | Latency from clicks vs detected notes | Yes |
| `lib/audio/scheduler.ts` | Look-ahead scheduling on the audio clock | Yes |
| `lib/audio/engine.ts` | Browser-only owner of AudioContext, mic, playback, suppression | Browser |
| `lib/lesson/*` | Riff schema (zod) and timeline expansion | Yes |
| `lib/game/scoring.ts` | Wait for Me and Play Along sessions, stars, XP, tempo advice | Yes |
| `lib/store/local.ts` | Settings and progress on the device | Browser |

## 4. Design system

**Direction:** a stage at night. Deep navy and charcoal surfaces, electric purple as the primary action colour, neon green for "correct / go", orange for "attention / try again". Six faint horizontal strings run across the background as the RiffQuest motif. The one bold element on each screen is the instrument itself (fretboard, tuner needle or highway); everything around it stays quiet.

| Token | Hex | Use |
|---|---|---|
| Stage 950 / 900 / 800 | `#060914` `#0A1024` `#0F1733` | Page and panel backgrounds |
| Amp 800 / 700 / 600 | `#191C24` `#232733` `#30364A` | Panels, controls, tracks |
| Volt (purple) | `#9D5CFF`, light `#C3A0FF` | Primary actions, next note, selection |
| Neon (green) | `#3DFF9A` | Correct notes, in tune, Start |
| Blaze (orange) | `#FF8A2A` | Wrong-note nudges, Stop, stars |
| Bone / Steel | `#EEF0F7` / `#9AA3C2` | Text / secondary text (≥ 6:1 on Stage 900) |

**Type:** Saira (variable width) condensed at 78% width and weight 800 for display; Manrope for interface and body text with tabular numerals.

**Interaction rules:** touch targets ≥ 44 px (main actions 56–72 px); the primary action on every screen is "Start" or "Start playing"; motion responds to the player (correct pop, wrong shake, count-in) and is disabled by the OS reduced-motion setting or the in-app setting; focus rings are always visible.

**Logo:** a plectrum outline (purple→green gradient) carrying a climbing riff line that ends in an orange quest marker. Wordmark in condensed italic Saira. Source in `src/components/Logo.tsx` and `public/icons/icon.svg`.

## 5. Data model (Phase 2 draft)

```
Family        id, name, created_at
User          id, family_id, role (parent | child), display_name, avatar, pin_hash | password_hash
Profile       user_id, handedness, guitar_type, daily_goal_min, genres[], settings_json
Riff          id, schema_version, json, licence, owner_user_id, published, created_at
Lesson        id, world, order, json
Attempt       id, user_id, riff_id, mode, bpm, accuracy, timing, stars, xp, started_at, duration_s
SkillStat     user_id, skill_key, ewma_accuracy, best_bpm, last_practised, next_review (spaced repetition)
Achievement   user_id, key, unlocked_at
Challenge     id, created_by (parent), for_user, riff_id, target_json, reward_text, due_at
Message       id, from_parent, to_user, text, read_at   (in-app only)
```

Device-local stores (`riffquest.settings.v1`, `riffquest.progress.v1`) become the offline cache and sync queue.

## 6. Security and privacy

- No public registration. Phase 2: parent account created by CLI seed; child profiles created by the parent; child sign-in by picture + PIN on trusted devices; parent area behind password (argon2id) and short session.
- Sessions: HTTP-only, Secure, SameSite=Lax cookies; CSRF protection on mutations; rate limiting on sign-in.
- Headers (live now): strict CSP (`default-src 'self'`), `Permissions-Policy: microphone=(self)`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `nosniff`, COOP.
- `robots: noindex`. No analytics, adverts, third-party scripts or fonts.
- Microphone audio is processed in memory only and discarded every 10 ms.
- Phase 1 has no login, so DEPLOYMENT.md puts proxy basic auth in front until Phase 2.

## 7. Optional AI coach (Phase 5)

Disabled by default. Designed as a server-side adapter (`/api/coach`) that receives only aggregated practice statistics (no names, no audio), with parent opt-in, a parent-visible transcript and a restricted system prompt. The core app never depends on it.
