# Riff and exercise format (schema version 1)

Content lives in JSON files under `src/content/riffs/`, separate from application code. Every file is validated by `src/lib/lesson/schema.ts` (zod) when the app builds and when content is imported. The Phase 2 riff editor reads and writes this format.

## Conventions

- **Strings** are numbered the guitarist's way: `1` = thinnest (high e), `6` = thickest (low E).
- **Frets:** `0` = open string, up to `24`.
- **Durations** are in beats. In 4/4: `1` = quarter note, `0.5` = eighth note, `2` = half note, `4` = whole note.
- **Fingers:** `0` open, `1` index, `2` middle, `3` ring, `4` little finger. Optional.
- Each section's length should be a whole number of bars (checked by the tests).

## Fields

| Field | Type | Required | Notes |
|---|---|---|---|
| `schemaVersion` | `1` | Yes | |
| `id` | string `a-z0-9-` | Yes | Unique, used in URLs |
| `title` | string ≤ 60 | Yes | |
| `artist` | string ≤ 60 | No | Default "RiffQuest Original" |
| `licence` | `original` · `public-domain` · `user-authorised` | Yes | `user-authorised` is for arrangements the parent has the right to use |
| `licenceNote` | string ≤ 200 | No | Shown under the riff |
| `description` | string ≤ 240 | Yes | |
| `difficulty` | 1–5 | Yes | |
| `techniques` | string[] | No | Used for library filters and adaptive learning |
| `tuning` | `standard` · `dropD` | No | Default `standard` |
| `timeSignature` | `{ beatsPerBar, beatUnit }` | No | Default 4/4 |
| `tempo` | `{ default, min, max, challenge? }` | Yes | BPM, 30–240, `min ≤ default ≤ max`; `challenge` earns bonus XP |
| `instructions` | string[1–6] | Yes | Short, child-friendly steps |
| `tips` | string[0–6] | No | |
| `sections` | Section[] | Yes | At least one note overall |

**Section:** `{ id, name, repeat (1–16, default 1), events: Event[] }`

**Event:** `{ "type": "note", string, fret, beats, finger?, technique? }` or `{ "type": "rest", beats }`

`technique` (optional): `h` hammer-on, `p` pull-off, `s` slide into the note, `pm` palm mute. Shown above the note in tab. Hammer-ons, pull-offs and slides are completed by the detector's legato events, so they don't need picking.

## Example

```json
{
  "schemaVersion": 1,
  "id": "robot-stomp",
  "title": "Robot Stomp",
  "licence": "original",
  "description": "A heavy, steady one-string riff on the A string.",
  "difficulty": 1,
  "techniques": ["one-string riff", "steady beat"],
  "tempo": { "default": 80, "min": 40, "max": 140, "challenge": 110 },
  "instructions": ["Everything is on the A string, the second thickest."],
  "sections": [
    {
      "id": "stomp",
      "name": "The stomp",
      "repeat": 2,
      "events": [
        { "type": "note", "string": 5, "fret": 0, "beats": 1, "finger": 0 },
        { "type": "note", "string": 5, "fret": 3, "beats": 1, "finger": 2 },
        { "type": "rest", "beats": 2 }
      ]
    }
  ]
}
```

## Riffs from the editor

Dad Mode → Riff editor writes exactly this format. Custom riff ids start with `custom-`, the `artist` defaults to "Dad" and the tag `from dad` is added. **Export JSON** downloads a riff; **Import JSON** accepts any valid schema v1 file (an id without the `custom-` prefix is replaced). Arrangements of commercial songs should only be entered with `licence: "user-authorised"` and a source note.

## Adding a built-in riff

1. Create `src/content/riffs/<id>.json`.
2. Import it in `src/content/riffs/index.ts` and add it to `RIFFS`.
3. Run `npm test`. The schema, bar-length and timing tests check the file.

## Planned extensions (version 2)

- `chord` events inside riffs (strumming is covered by the lesson `rhythm` step for now).
- MusicXML and Guitar Pro import where the file is authorised; export to MusicXML.

Older versions will be migrated on load, so saved custom content keeps working.

## Lessons (world files)

Worlds live in `src/content/lessons/world-N.json` and are validated by `src/lib/lesson/lessons.ts`.

`World { id, title, description, lessons[] }` · `Lesson { id, title, objective, minutes, xp, boss?, steps[] }`

| Step `type` | Fields | Completes when |
|---|---|---|
| `info` | `title`, `body[]` (1–5 short paragraphs), optional `visual` | Always |
| `choice` | `question`, `options[]`, `answer` (index), `explain`, optional `visual` | Correct option picked (wrong picks just say "have another go") |
| `checklist` | `title`, `items[]` | Every item ticked |
| `tap` | `prompt`, `target {string, fret?}`, `hint` | The right string (and fret) is tapped on the fretboard |
| `play` | `prompt`, `target {string, fret}`, `finger?`, `hint` | The microphone hears that note, or "I played it" without a mic |
| `tuner` | `prompt` | All six strings tuned in the tuner, or "My guitar is tuned" |
| `chord` | `chord`, `mode` (`strings`/`strum`), `prompt` | Every string heard, or the strum recognised, or self-check |
| `changes` | `chords[]` (2–4), `rounds`, `prompt` | All changes strummed; average change time recorded |
| `rhythm` | `prompt`, `patterns[]` (`quarters`, `eighths`, `campfire`, `chuck`, `gallop`; one per bar, repeating), `bars` (1–8), `bpm`, `chords[]?` (one per bar), `target` (0.3–1, default 0.7) | A run gets at least `target` of the strums on time (microphone or strum button) |
| `exercise` | `prompt`, `riffId`, `section?`, `mode` (`wait`/`playalong`), `stars`, `bpm?` | The riff player run earns the stars. Must be the last step |

Chord ids: `Em Am E A D G C Fmini Dm F E5 A5 D5 G5`.

Visuals: `guitar-parts`, `pick`, `chord { chord }`, `fretboard { markers[], highlightStrings[], noteNames }`, `tab { notes[] }`.

Lessons unlock in order, and each world opens when the previous world's boss is beaten. Choosing "Seven Nation Army on one string" at setup, or "Unlock all lessons" in Dad Mode, opens the whole world.
