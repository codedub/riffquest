/**
 * Shared playhead position in beats. The player writes it (from the audio clock
 * in Play Along, or eased towards the current note in Wait for Me); the tab and
 * highway views read it every animation frame and move their SVG directly,
 * so scrolling never triggers React re-renders.
 */
export class Playhead {
  beat = 0;
  target = 0;
  /** "clock": beat is set externally. "ease": beat eases towards target. */
  mode: "clock" | "ease" = "ease";

  step(): number {
    if (this.mode === "ease") {
      const d = this.target - this.beat;
      this.beat = Math.abs(d) < 0.001 ? this.target : this.beat + d * 0.16;
    }
    return this.beat;
  }

  jump(beat: number): void {
    this.beat = beat;
    this.target = beat;
  }
}
