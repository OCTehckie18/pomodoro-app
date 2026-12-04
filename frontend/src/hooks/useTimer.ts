import { useCallback, useEffect, useReducer, useRef } from "react";
import { createTimerState, formatClock, timerReducer } from "../lib/timer";
import type { Mode, Settings } from "../lib/types";

const LABEL: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };

/**
 * Drives the timer reducer from a wall-clock interval. Using timestamps (not
 * a decrementing counter) keeps the clock accurate even when the tab is throttled.
 */
export function useTimer(settings: Settings, onFinish: (finished: Mode) => void) {
  const [state, dispatch] = useReducer(timerReducer, settings, createTimerState);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  // Keep reducer settings in sync with the settings form.
  useEffect(() => {
    dispatch({ type: "settings", settings });
  }, [settings]);

  useEffect(() => {
    if (state.status !== "running") return;
    const id = setInterval(() => dispatch({ type: "tick", now: Date.now() }), 250);
    return () => clearInterval(id);
  }, [state.status]);

  // Fire side effects exactly once per finished session.
  const seen = useRef(0);
  useEffect(() => {
    if (state.finishedCount > seen.current && state.lastFinished) {
      seen.current = state.finishedCount;
      onFinishRef.current(state.lastFinished);
    }
  }, [state.finishedCount, state.lastFinished]);

  useEffect(() => {
    document.title =
      state.status === "running"
        ? `${formatClock(state.remaining)} · ${LABEL[state.mode]} · FocusFlow`
        : "FocusFlow";
  }, [state.status, state.remaining, state.mode]);

  return {
    state,
    start: useCallback(() => dispatch({ type: "start", now: Date.now() }), []),
    pause: useCallback(() => dispatch({ type: "pause", now: Date.now() }), []),
    resume: useCallback(() => dispatch({ type: "resume", now: Date.now() }), []),
    reset: useCallback(() => dispatch({ type: "reset" }), []),
    skip: useCallback(() => dispatch({ type: "skip" }), []),
    setMode: useCallback((mode: Mode) => dispatch({ type: "setMode", mode }), []),
  };
}

export { LABEL as MODE_LABEL };
