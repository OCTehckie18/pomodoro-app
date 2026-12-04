import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  createTimerState,
  durationSeconds,
  formatClock,
  nextMode,
  progress,
  sanitizeSettings,
  timerReducer,
  type TimerState,
} from "./timer";

const T0 = 1_000_000;

/** Run a session to completion by ticking past its end time. */
function runToEnd(state: TimerState, at: number): TimerState {
  const started = timerReducer(state, { type: "start", now: at });
  return timerReducer(started, { type: "tick", now: at + state.remaining * 1000 });
}

describe("defaults", () => {
  it("uses 25/5/15 minute sessions", () => {
    expect(durationSeconds("focus", DEFAULT_SETTINGS)).toBe(25 * 60);
    expect(durationSeconds("short", DEFAULT_SETTINGS)).toBe(5 * 60);
    expect(durationSeconds("long", DEFAULT_SETTINGS)).toBe(15 * 60);
  });

  it("starts idle in focus mode", () => {
    const s = createTimerState();
    expect(s.mode).toBe("focus");
    expect(s.status).toBe("idle");
    expect(s.remaining).toBe(1500);
  });
});

describe("controls", () => {
  it("start -> running with an end time", () => {
    const s = timerReducer(createTimerState(), { type: "start", now: T0 });
    expect(s.status).toBe("running");
    expect(s.endsAt).toBe(T0 + 1500 * 1000);
  });

  it("tick reduces remaining time", () => {
    let s = timerReducer(createTimerState(), { type: "start", now: T0 });
    s = timerReducer(s, { type: "tick", now: T0 + 10_000 });
    expect(s.remaining).toBe(1490);
  });

  it("pause freezes remaining time and resume continues from it", () => {
    let s = timerReducer(createTimerState(), { type: "start", now: T0 });
    s = timerReducer(s, { type: "pause", now: T0 + 60_000 });
    expect(s.status).toBe("paused");
    expect(s.remaining).toBe(1440);
    // time passing while paused changes nothing
    s = timerReducer(s, { type: "tick", now: T0 + 600_000 });
    expect(s.remaining).toBe(1440);
    s = timerReducer(s, { type: "resume", now: T0 + 600_000 });
    expect(s.status).toBe("running");
    expect(s.endsAt).toBe(T0 + 600_000 + 1440 * 1000);
  });

  it("reset returns to the full duration and idle", () => {
    let s = timerReducer(createTimerState(), { type: "start", now: T0 });
    s = timerReducer(s, { type: "tick", now: T0 + 30_000 });
    s = timerReducer(s, { type: "reset" });
    expect(s.status).toBe("idle");
    expect(s.remaining).toBe(1500);
    expect(s.endsAt).toBeNull();
  });

  it("starting twice does not move the end time", () => {
    const a = timerReducer(createTimerState(), { type: "start", now: T0 });
    const b = timerReducer(a, { type: "start", now: T0 + 5000 });
    expect(b.endsAt).toBe(a.endsAt);
  });
});

describe("session flow", () => {
  it("finishing a focus session counts it and moves to a short break", () => {
    const s = runToEnd(createTimerState(), T0);
    expect(s.mode).toBe("short");
    expect(s.cycle).toBe(1);
    expect(s.finishedCount).toBe(1);
    expect(s.lastFinished).toBe("focus");
    expect(s.status).toBe("idle");
    expect(s.remaining).toBe(300);
  });

  it("a long break comes after the configured number of focus sessions", () => {
    let s = createTimerState({ ...DEFAULT_SETTINGS, longEvery: 2 });
    s = runToEnd(s, T0); // focus 1 -> short
    expect(s.mode).toBe("short");
    s = runToEnd(s, T0 * 2); // short -> focus
    expect(s.mode).toBe("focus");
    s = runToEnd(s, T0 * 3); // focus 2 -> long
    expect(s.mode).toBe("long");
    expect(s.remaining).toBe(900);
    s = runToEnd(s, T0 * 4); // long -> focus, cycle resets
    expect(s.mode).toBe("focus");
    expect(s.cycle).toBe(0);
  });

  it("breaks do not count as completed focus sessions in cycle", () => {
    let s = runToEnd(createTimerState(), T0);
    s = runToEnd(s, T0 * 2);
    expect(s.cycle).toBe(1);
    expect(s.finishedCount).toBe(2);
  });

  it("auto-start begins the next session immediately", () => {
    const s = runToEnd(createTimerState({ ...DEFAULT_SETTINGS, autoStart: true }), T0);
    expect(s.mode).toBe("short");
    expect(s.status).toBe("running");
    expect(s.endsAt).not.toBeNull();
  });

  it("without auto-start the next session waits", () => {
    const s = runToEnd(createTimerState(), T0);
    expect(s.status).toBe("idle");
    expect(s.endsAt).toBeNull();
  });

  it("skip moves on without counting the session", () => {
    const s = timerReducer(createTimerState(), { type: "skip" });
    expect(s.mode).toBe("short");
    expect(s.finishedCount).toBe(0);
    expect(s.cycle).toBe(0);
  });

  it("nextMode helper", () => {
    expect(nextMode("focus", 1, 4)).toBe("short");
    expect(nextMode("focus", 4, 4)).toBe("long");
    expect(nextMode("short", 1, 4)).toBe("focus");
    expect(nextMode("long", 0, 4)).toBe("focus");
  });
});

describe("settings", () => {
  it("changing durations while idle updates the clock", () => {
    const s = timerReducer(createTimerState(), {
      type: "settings",
      settings: { ...DEFAULT_SETTINGS, focus: 50 },
    });
    expect(s.remaining).toBe(3000);
  });

  it("changing durations while running keeps the current countdown", () => {
    let s = timerReducer(createTimerState(), { type: "start", now: T0 });
    s = timerReducer(s, { type: "settings", settings: { ...DEFAULT_SETTINGS, focus: 50 } });
    expect(s.remaining).toBe(1500);
    expect(s.settings.focus).toBe(50);
  });

  it("sanitizeSettings clamps and rounds values", () => {
    const s = sanitizeSettings({ focus: 0, short: 999, long: 20.4, longEvery: NaN as unknown as number });
    expect(s.focus).toBe(1);
    expect(s.short).toBe(60);
    expect(s.long).toBe(20);
    expect(s.longEvery).toBe(DEFAULT_SETTINGS.longEvery);
  });
});

describe("display helpers", () => {
  it("formatClock pads minutes and seconds", () => {
    expect(formatClock(1500)).toBe("25:00");
    expect(formatClock(65)).toBe("01:05");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(-5)).toBe("00:00");
  });

  it("progress goes from 0 to 1", () => {
    const s = createTimerState();
    expect(progress(s)).toBe(0);
    expect(progress({ ...s, remaining: 750 })).toBeCloseTo(0.5);
    expect(progress({ ...s, remaining: 0 })).toBe(1);
  });
});
