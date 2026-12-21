import { describe, expect, it, vi } from "vitest";
import { LookaheadScheduler } from "@/lib/audio/scheduler";
import { Playhead } from "@/lib/game/playhead";

describe("LookaheadScheduler", () => {
  it("runs items in time order only once they are inside the horizon", () => {
    let now = 0;
    const ran: number[] = [];
    const s = new LookaheadScheduler(() => now, [300, 100, 200].map((at) => ({ at, run: (t: number) => ran.push(t) })), 150);
    s.tick();
    expect(ran).toEqual([100]);
    now = 100;
    s.tick();
    expect(ran).toEqual([100, 200]);
    now = 1000;
    s.tick();
    expect(ran).toEqual([100, 200, 300]);
    expect(s.done).toBe(true);
  });
  it("stop prevents later items", () => {
    vi.useFakeTimers();
    let now = 0;
    const run = vi.fn();
    const s = new LookaheadScheduler(() => now, [{ at: 500, run }]);
    s.start();
    s.stop();
    now = 1000;
    vi.advanceTimersByTime(200);
    expect(run).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe("Playhead", () => {
  it("eases to its target and settles exactly", () => {
    const p = new Playhead();
    p.target = 4;
    for (let i = 0; i < 200; i++) p.step();
    expect(p.beat).toBe(4);
  });
  it("in clock mode stays where it is set", () => {
    const p = new Playhead();
    p.mode = "clock";
    p.beat = 2.5;
    p.target = 10;
    p.step();
    expect(p.beat).toBe(2.5);
  });
});
