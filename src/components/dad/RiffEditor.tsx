"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { LookaheadScheduler } from "@/lib/audio/scheduler";
import {
  DURATIONS,
  addNote,
  addRest,
  beatsToFillBar,
  moveEvent,
  newDraft,
  newSection,
  removeAt,
  sectionBeats,
  setBeats,
  setFinger,
  validateDraft,
  type Draft,
  type DraftSection,
} from "@/lib/lesson/editor";
import type { Riff } from "@/lib/lesson/schema";
import { buildTimeline } from "@/lib/lesson/timeline";
import { TUNINGS, stringLabel, type StringNumber } from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";
import { findCustomRiff, refreshCustomRiffs, saveCustomRiff } from "@/lib/store/customRiffs";
import { useSettings } from "@/lib/store/local";
import { Fretboard, type FretMarker } from "../Fretboard";
import { Button, Icon, RangeSlider, Segmented } from "../ui";

const DRAFT_KEY = "rq.editor.import";
const input = "focus-ring w-full rounded-xl border border-white/10 bg-stage-950 px-4 py-3 text-bone placeholder:text-steel-dim";

function draftFromRiff(r: Riff): Draft {
  return JSON.parse(JSON.stringify(r)) as Draft;
}

export function RiffEditor() {
  const settings = useSettings();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [published, setPublished] = useState(false);
  const [secIdx, setSecIdx] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [beats, setBeatsChoice] = useState(1);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const sched = useRef<LookaheadScheduler | null>(null);
  const history = useRef<Draft[]>([]);

  // Load: ?id=existing, ?import=1 (from the library page), otherwise a new draft
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("id");
    (async () => {
      if (id) {
        if (!findCustomRiff(id)) await refreshCustomRiffs();
        const found = findCustomRiff(id);
        if (found) {
          setDraft(draftFromRiff(found.riff));
          setPublished(found.published);
          return;
        }
      }
      if (q.get("import") === "1") {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        sessionStorage.removeItem(DRAFT_KEY);
        if (raw) {
          setDraft(JSON.parse(raw));
          return;
        }
      }
      setDraft(newDraft());
    })();
    return () => sched.current?.stop();
  }, []);

  const check = useMemo(() => (draft ? validateDraft(draft) : null), [draft]);
  if (!draft) return null;
  const sec = draft.sections[Math.min(secIdx, draft.sections.length - 1)];
  const bpb = draft.timeSignature?.beatsPerBar ?? 4;

  const update = (d: Draft) => {
    history.current = [...history.current.slice(-49), draft];
    setDraft(d);
    setMsg(null);
  };
  const updateSection = (s: DraftSection) => update({ ...draft, sections: draft.sections.map((x, i) => (i === secIdx ? s : x)) });
  const undo = () => {
    const prev = history.current.pop();
    if (prev) setDraft(prev);
  };

  const insertAt = sel === null ? sec.events.length : sel + 1;
  const onTap = async (s: StringNumber, f: number) => {
    const e = getAudioEngine();
    await e.ensureContext();
    e.playNote(TUNINGS.standard.strings[s - 1] + f, { durationMs: 900 });
    updateSection(addNote(sec, s, f, beats, insertAt));
    setSel(insertAt);
  };

  const listen = async () => {
    if (playing) {
      sched.current?.stop();
      setPlaying(false);
      return;
    }
    const r = validateDraft(draft);
    if (!r.ok) return setMsg({ ok: false, text: r.errors[0] });
    const e = getAudioEngine();
    await e.ensureContext();
    const ms = 60000 / r.riff.tempo.default;
    const t0 = e.now() + 200;
    const tl = buildTimeline(r.riff);
    sched.current = new LookaheadScheduler(
      () => e.now(),
      tl.notes.map((n) => ({ at: t0 + n.beat * ms, run: (at: number) => e.playNote(n.midi, { atMs: at, durationMs: Math.min(n.beats * ms, 1500) }) })),
    );
    sched.current.start();
    setPlaying(true);
    setTimeout(() => setPlaying(false), tl.totalBeats * ms + 600);
  };

  const save = async (publish: boolean, thenTest = false) => {
    const r = validateDraft(draft);
    if (!r.ok) return setMsg({ ok: false, text: r.errors.join(" ") });
    setBusy(true);
    const res = await saveCustomRiff(r.riff, publish);
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: res.error });
    setPublished(publish);
    setMsg({ ok: true, text: publish ? "Published. It’s now in his riff list under “From Dad”." : "Saved as a draft. Only you can see it." });
    if (thenTest) window.location.href = `/play/custom?id=${encodeURIComponent(r.riff.id)}`;
  };

  const exportJson = () => {
    const r = validateDraft(draft);
    const data = r.ok ? r.riff : draft;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${draft.id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const markers: FretMarker[] = [];
  const selected = sel !== null ? sec.events[sel] : undefined;
  if (selected?.type === "note") markers.push({ string: selected.string as StringNumber, fret: selected.fret, kind: "next", finger: selected.finger, key: `sel-${sel}` });
  const fill = beatsToFillBar(sec, bpb);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pb-14 pt-4 sm:px-6">
      <header className="flex flex-wrap items-center gap-3">
        <Link href="/dad/riffs" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to your riffs">
          <Icon name="back" />
        </Link>
        <input
          className="display focus-ring min-w-0 flex-1 rounded-xl bg-transparent px-2 py-1 text-4xl text-bone hover:bg-white/5"
          value={draft.title}
          onChange={(e) => update({ ...draft, title: e.target.value.slice(0, 60) })}
          aria-label="Riff title"
          data-testid="editor-title"
        />
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${published ? "bg-neon/15 text-neon" : "bg-white/5 text-steel"}`}>{published ? "Published" : "Draft"}</span>
      </header>

      <div className="flex flex-wrap gap-2">
        <Button onClick={listen} data-testid="editor-listen">
          <Icon name={playing ? "stop" : "ear"} size={18} /> {playing ? "Stop" : "Listen"}
        </Button>
        <Button onClick={undo} disabled={history.current.length === 0}>
          <Icon name="back" size={18} /> Undo
        </Button>
        <span className="flex-1" />
        <Button onClick={() => save(false)} disabled={busy} data-testid="editor-save">
          Save draft
        </Button>
        <Button onClick={() => save(published, true)} disabled={busy}>
          <Icon name="mic" size={18} /> Save and test with guitar
        </Button>
        <Button variant="go" onClick={() => save(true)} disabled={busy} data-testid="editor-publish">
          Publish to his riffs
        </Button>
      </div>
      {msg && (
        <p className={`rounded-xl px-4 py-3 text-sm font-semibold ${msg.ok ? "bg-neon/10 text-neon" : "bg-blaze/10 text-blaze-light"}`} role="status" data-testid="editor-msg">
          {msg.text}
        </p>
      )}

      {/* Sections */}
      <section className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<string>
            label="Section"
            size="sm"
            value={sec.id}
            onChange={(id) => {
              setSecIdx(draft.sections.findIndex((s) => s.id === id));
              setSel(null);
            }}
            options={draft.sections.map((s) => ({ value: s.id, label: s.name }))}
          />
          <Button
            variant="ghost"
            onClick={() => {
              update({ ...draft, sections: [...draft.sections, newSection(draft.sections)] });
              setSecIdx(draft.sections.length);
              setSel(null);
            }}
          >
            + Section
          </Button>
          <span className="flex-1" />
          <label className="text-sm text-steel">
            Name{" "}
            <input className="focus-ring ml-1 h-9 w-32 rounded-lg border border-white/10 bg-stage-950 px-2 text-bone" value={sec.name} maxLength={40} onChange={(e) => updateSection({ ...sec, name: e.target.value || "Part" })} />
          </label>
          <label className="text-sm text-steel">
            Play{" "}
            <select className="focus-ring ml-1 h-9 rounded-lg border border-white/10 bg-stage-950 px-2 text-bone" value={sec.repeat ?? 1} onChange={(e) => updateSection({ ...sec, repeat: Number(e.target.value) })}>
              {[1, 2, 3, 4, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
          {draft.sections.length > 1 && (
            <Button
              variant="ghost"
              onClick={() => {
                update({ ...draft, sections: draft.sections.filter((_, i) => i !== secIdx) });
                setSecIdx(0);
                setSel(null);
              }}
            >
              Delete section
            </Button>
          )}
        </div>

        {/* Note input */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-steel">Next note length</span>
          <Segmented<string> label="Note length" size="sm" value={String(beats)} onChange={(v) => setBeatsChoice(Number(v))} options={DURATIONS.map((d) => ({ value: String(d.beats), label: d.label }))} />
          <Button onClick={() => updateSection(addRest(sec, beats, insertAt))}>Add rest</Button>
          {fill > 0 && (
            <Button variant="ghost" onClick={() => updateSection(addRest(sec, fill))}>
              Fill bar with rest
            </Button>
          )}
        </div>
        <p className="mt-2 text-sm text-steel">Tap the fretboard to add a note{sel !== null ? " after the selected one" : ""}. Fingers are suggested automatically for frets 1–4.</p>
        <div className="mt-3" data-testid="editor-fretboard">
          <Fretboard tuning={TUNINGS.standard} handedness={settings.handedness} showNoteNames markers={markers} onTap={onTap} highlightStrings={selected?.type === "note" ? [selected.string as StringNumber] : []} />
        </div>

        {/* Event strip */}
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold text-steel">
              {sec.events.length} event{sec.events.length === 1 ? "" : "s"} · {sectionBeats(sec)} beats · {(sectionBeats(sec) / bpb).toFixed(sectionBeats(sec) % bpb ? 1 : 0)} bars
            </p>
            {sel !== null && (
              <Button variant="ghost" onClick={() => setSel(null)}>
                Add at the end
              </Button>
            )}
          </div>
          <ol className="mt-2 flex flex-wrap items-center gap-1.5" data-testid="editor-events">
            {sec.events.map((e, i) => {
              const before = sec.events.slice(0, i).reduce((a, x) => a + x.beats, 0);
              const barStart = i > 0 && before % bpb === 0;
              const label = e.type === "note" ? `${stringLabel(TUNINGS.standard, e.string as StringNumber)}${e.fret}` : "rest";
              return (
                <li key={i} className="flex items-center gap-1.5">
                  {barStart && <span className="h-8 w-0.5 bg-steel-dim" aria-hidden="true" />}
                  <button
                    type="button"
                    onClick={() => setSel(sel === i ? null : i)}
                    aria-pressed={sel === i}
                    className={`focus-ring rounded-lg border px-2.5 py-1.5 text-sm font-bold ${sel === i ? "border-volt bg-volt text-white" : e.type === "rest" ? "border-white/10 bg-stage-950 text-steel" : "border-white/10 bg-stage-900 text-bone"}`}
                    title={e.type === "note" ? noteName(TUNINGS.standard.strings[e.string - 1] + e.fret) : "Rest"}
                  >
                    {label}
                    <span className="ml-1 text-xs font-semibold opacity-70">{DURATIONS.find((d) => d.beats === e.beats)?.short ?? e.beats}</span>
                  </button>
                </li>
              );
            })}
            {sec.events.length === 0 && <li className="text-sm text-steel-dim">No notes yet. Tap the fretboard.</li>}
          </ol>
          {sel !== null && sec.events[sel] && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-stage-900 p-3">
              <span className="text-sm font-semibold text-steel">Selected:</span>
              <Button variant="ghost" onClick={() => (updateSection(moveEvent(sec, sel, -1)), setSel(Math.max(0, sel - 1)))} aria-label="Move earlier">
                ◀
              </Button>
              <Button variant="ghost" onClick={() => (updateSection(moveEvent(sec, sel, 1)), setSel(Math.min(sec.events.length - 1, sel + 1)))} aria-label="Move later">
                ▶
              </Button>
              <Segmented<string> label="Length" size="sm" value={String(sec.events[sel].beats)} onChange={(v) => updateSection(setBeats(sec, sel, Number(v)))} options={DURATIONS.map((d) => ({ value: String(d.beats), label: d.short }))} />
              {sec.events[sel].type === "note" && (
                <label className="text-sm text-steel">
                  Finger{" "}
                  <select
                    className="focus-ring ml-1 h-9 rounded-lg border border-white/10 bg-stage-950 px-2 text-bone"
                    value={(sec.events[sel] as { finger?: number }).finger ?? ""}
                    onChange={(e) => updateSection(setFinger(sec, sel, e.target.value === "" ? undefined : Number(e.target.value)))}
                  >
                    <option value="">None</option>
                    <option value={0}>Open</option>
                    {[1, 2, 3, 4].map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Button
                variant="ghost"
                onClick={() => {
                  updateSection(removeAt(sec, sel));
                  setSel(sel > 0 ? sel - 1 : null);
                }}
              >
                Delete
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Details */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel space-y-4 p-4 sm:p-5">
          <h2 className="display-wide text-lg text-bone">Details</h2>
          <label className="block text-sm font-semibold text-steel">
            Description
            <input className={`${input} mt-1`} value={draft.description} maxLength={240} onChange={(e) => update({ ...draft, description: e.target.value })} />
          </label>
          <RangeSlider
            id="ed-tempo"
            label="Tempo"
            min={40}
            max={200}
            value={draft.tempo.default}
            valueLabel={`${draft.tempo.default} BPM`}
            onChange={(v) => update({ ...draft, tempo: { default: v, min: Math.max(30, Math.min(40, v)), max: Math.min(240, Math.max(v + 40, 140)) } })}
          />
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-steel">Difficulty</span>
            <Segmented<string> label="Difficulty" size="sm" value={String(draft.difficulty)} onChange={(v) => update({ ...draft, difficulty: Number(v) })} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))} />
            <span className="text-sm font-semibold text-steel">Beats per bar</span>
            <Segmented<string>
              label="Beats per bar"
              size="sm"
              value={String(bpb)}
              onChange={(v) => update({ ...draft, timeSignature: { beatsPerBar: Number(v), beatUnit: 4 } })}
              options={[
                { value: "3", label: "3" },
                { value: "4", label: "4" },
              ]}
            />
          </div>
          <label className="block text-sm font-semibold text-steel">
            Where is this from?
            <select className={`${input} mt-1`} value={draft.licence} onChange={(e) => update({ ...draft, licence: e.target.value as Draft["licence"] })}>
              <option value="original">I wrote it (original)</option>
              <option value="public-domain">Public domain tune</option>
              <option value="user-authorised">An arrangement I’m allowed to use</option>
            </select>
          </label>
          {draft.licence !== "original" && (
            <label className="block text-sm font-semibold text-steel">
              Source note
              <input className={`${input} mt-1`} value={draft.licenceNote ?? ""} maxLength={200} placeholder="e.g. From my licensed songbook, for home practice" onChange={(e) => update({ ...draft, licenceNote: e.target.value })} />
            </label>
          )}
        </div>
        <div className="panel space-y-4 p-4 sm:p-5">
          <h2 className="display-wide text-lg text-bone">Instructions for him</h2>
          <label className="block text-sm font-semibold text-steel">
            Steps, one per line (up to 6)
            <textarea className={`${input} mt-1 min-h-[110px]`} value={(draft.instructions ?? []).join("\n")} onChange={(e) => update({ ...draft, instructions: e.target.value.split("\n").slice(0, 6) })} />
          </label>
          <label className="block text-sm font-semibold text-steel">
            Tips, one per line (optional)
            <textarea className={`${input} mt-1 min-h-[80px]`} value={(draft.tips ?? []).join("\n")} onChange={(e) => update({ ...draft, tips: e.target.value.split("\n").slice(0, 6) })} />
          </label>
          {check && !check.ok && <p className="text-sm text-blaze-light">To publish: {check.errors.join(" ")}</p>}
          {check?.ok && check.warnings.map((w) => <p key={w} className="text-sm text-blaze-light">{w}</p>)}
          <Button variant="ghost" onClick={exportJson}>
            Export JSON
          </Button>
        </div>
      </section>
    </div>
  );
}

export { DRAFT_KEY };
