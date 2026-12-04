import type { Mode, Settings, Status } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  focus: 25,
  short: 5,
  long: 15,
  longEvery: 4,
  autoStart: false,
  sound: true,
};

export interface TimerState {
  mode: Mode;
  status: Status;
  /** Seconds left in the current session. */
  remaining: number;
  /** Epoch ms when the running session ends (null unless running). */
  endsAt: number | null;
  /** Focus sessions completed since the last long break. */
  cycle: number;
  /** Increments every time a session finishes (used to trigger side effects). */
  finishedCount: number;
  /** Mode of the session that most recently finished. */
  lastFinished: Mode | null;
  settings: Settings;
}

export type TimerAction =
  | { type: "start"; now: number }
  | { type: "pause"; now: number }
  | { type: "resume"; now: number }
  | { type: "reset" }
  | { type: "skip" }
  | { type: "tick"; now: number }
  | { type: "setMode"; mode: Mode }
  | { type: "settings"; settings: Settings };

export function durationSeconds(mode: Mode, s: Settings): number {
  return Math.round(s[mode] * 60);
}

export function createTimerState(settings: Settings = DEFAULT_SETTINGS): TimerState {
  return {
    mode: "focus",
    status: "idle",
    remaining: durationSeconds("focus", settings),
    endsAt: null,
    cycle: 0,
    finishedCount: 0,
    lastFinished: null,
    settings,
  };
}

/** Decide which mode follows the one that just finished. */
export function nextMode(mode: Mode, cycleAfter: number, longEvery: number): Mode {
  if (mode !== "focus") return "focus";
  return cycleAfter >= longEvery ? "long" : "short";
}

function finish(state: TimerState, now: number): TimerState {
  const { mode, settings } = state;
  const cycle = mode === "focus" ? state.cycle + 1 : mode === "long" ? 0 : state.cycle;
  const next = nextMode(mode, cycle, settings.longEvery);
  const remaining = durationSeconds(next, settings);
  const auto = settings.autoStart;
  return {
    ...state,
    mode: next,
    cycle,
    remaining,
    status: auto ? "running" : "idle",
    endsAt: auto ? now + remaining * 1000 : null,
    finishedCount: state.finishedCount + 1,
    lastFinished: mode,
  };
}

export function timerReducer(state: TimerState, action: TimerAction): TimerState {
  switch (action.type) {
    case "start":
    case "resume":
      if (state.status === "running") return state;
      return { ...state, status: "running", endsAt: action.now + state.remaining * 1000 };

    case "pause":
      if (state.status !== "running" || state.endsAt === null) return state;
      return {
        ...state,
        status: "paused",
        remaining: Math.max(0, Math.ceil((state.endsAt - action.now) / 1000)),
        endsAt: null,
      };

    case "reset":
      return {
        ...state,
        status: "idle",
        endsAt: null,
        remaining: durationSeconds(state.mode, state.settings),
      };

    case "skip": {
      // Skipping moves to the next session without counting the current one.
      const cycle = state.mode === "long" ? 0 : state.cycle;
      const mode: Mode = state.mode === "focus" ? "short" : "focus";
      return {
        ...state,
        mode,
        cycle,
        status: "idle",
        endsAt: null,
        remaining: durationSeconds(mode, state.settings),
      };
    }

    case "tick": {
      if (state.status !== "running" || state.endsAt === null) return state;
      if (action.now >= state.endsAt) return finish(state, action.now);
      const remaining = Math.ceil((state.endsAt - action.now) / 1000);
      return remaining === state.remaining ? state : { ...state, remaining };
    }

    case "setMode":
      return {
        ...state,
        mode: action.mode,
        status: "idle",
        endsAt: null,
        remaining: durationSeconds(action.mode, state.settings),
      };

    case "settings": {
      const next = { ...state, settings: action.settings };
      // Only re-seed the clock if nothing is in progress.
      return state.status === "idle"
        ? { ...next, remaining: durationSeconds(state.mode, action.settings) }
        : next;
    }
  }
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** 0..1 fraction of the current session that has elapsed. */
export function progress(state: TimerState): number {
  const total = durationSeconds(state.mode, state.settings);
  return total === 0 ? 0 : Math.min(1, Math.max(0, 1 - state.remaining / total));
}

/** Clamp user-entered settings to sane values. */
export function sanitizeSettings(input: Partial<Settings>): Settings {
  const clamp = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  };
  return {
    focus: clamp(input.focus, 1, 180, DEFAULT_SETTINGS.focus),
    short: clamp(input.short, 1, 60, DEFAULT_SETTINGS.short),
    long: clamp(input.long, 1, 120, DEFAULT_SETTINGS.long),
    longEvery: clamp(input.longEvery, 2, 12, DEFAULT_SETTINGS.longEvery),
    autoStart: Boolean(input.autoStart),
    sound: input.sound === undefined ? DEFAULT_SETTINGS.sound : Boolean(input.sound),
  };
}
