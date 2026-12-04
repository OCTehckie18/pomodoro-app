import { formatClock, progress, type TimerState } from "../lib/timer";
import type { Mode } from "../lib/types";
import { MODE_LABEL } from "../hooks/useTimer";

interface Props {
  state: TimerState;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSetMode: (m: Mode) => void;
}

const R = 118;
const CIRC = 2 * Math.PI * R;
const MODES: Mode[] = ["focus", "short", "long"];

export default function TimerCard({ state, onStart, onPause, onResume, onReset, onSkip, onSetMode }: Props) {
  const { mode, status, remaining, cycle, settings } = state;
  const offset = CIRC * progress(state);
  const started = status !== "idle" || remaining !== settings[mode] * 60;

  return (
    <section className="card flex flex-col items-center gap-6 py-8" data-mode={mode} aria-label="Pomodoro timer">
      <div role="tablist" aria-label="Session type" className="flex rounded-xl border border-line bg-bg p-1">
        {MODES.map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => onSetMode(m)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition duration-200 ${
              mode === m ? "bg-surface text-accent shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>

      <div className="relative grid h-[280px] w-[280px] place-items-center sm:h-[300px] sm:w-[300px]">
        <svg viewBox="0 0 260 260" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="130" cy="130" r={R} fill="none" strokeWidth="8" className="stroke-line" />
          <circle
            cx="130"
            cy="130"
            r={R}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            className="stroke-accent"
            style={{
              strokeDasharray: CIRC,
              strokeDashoffset: offset,
              transition: "stroke-dashoffset 0.4s linear, stroke 0.4s ease",
            }}
          />
        </svg>
        <div className="text-center">
          <div
            className="font-mono text-6xl font-semibold tabular-nums tracking-tight sm:text-7xl"
            role="timer"
            aria-live="off"
            data-testid="clock"
          >
            {formatClock(remaining)}
          </div>
          <div className="mt-2 text-sm font-medium text-accent transition-colors duration-300">
            {status === "running" ? MODE_LABEL[mode] : status === "paused" ? "Paused" : `Ready · ${MODE_LABEL[mode]}`}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {status === "idle" && (
          <button className="btn-primary px-8" onClick={onStart}>
            Start
          </button>
        )}
        {status === "running" && (
          <button className="btn-primary px-8" onClick={onPause}>
            Pause
          </button>
        )}
        {status === "paused" && (
          <button className="btn-primary px-8" onClick={onResume}>
            Resume
          </button>
        )}
        <button className="btn-ghost" onClick={onReset} disabled={!started}>
          Reset
        </button>
        <button className="btn-ghost" onClick={onSkip} title="Skip to next session">
          Skip
        </button>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted" aria-label={`${cycle} of ${settings.longEvery} sessions before long break`}>
        {Array.from({ length: settings.longEvery }, (_, i) => (
          <span
            key={i}
            className={`h-2 w-2 rounded-full transition-colors duration-300 ${i < cycle ? "bg-accent" : "bg-line"}`}
          />
        ))}
        <span className="ml-1">
          {cycle}/{settings.longEvery} until long break
        </span>
      </div>
    </section>
  );
}
