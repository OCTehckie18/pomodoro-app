import { formatMinutes, lastDays, type Summary } from "../lib/stats";
import type { SessionRecord } from "../lib/types";

interface Props {
  summary: Summary;
  sessions: SessionRecord[];
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-bg px-4 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-muted">{hint}</div>}
    </div>
  );
}

export default function StatsPanel({ summary, sessions }: Props) {
  const days = lastDays(sessions, 7);
  const max = Math.max(30, ...days.map((d) => d.minutes));

  return (
    <section className="card" aria-label="Productivity statistics">
      <h2 className="mb-3 text-sm font-semibold">Today</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Focus time" value={formatMinutes(summary.todayMinutes)} hint="today" />
        <Stat label="Sessions" value={summary.todaySessions} hint="completed today" />
        <Stat label="Tasks done" value={summary.tasksDoneToday} hint={`${summary.tasksOpen} open`} />
        <Stat label="All time" value={formatMinutes(summary.totalMinutes)} hint={`${summary.totalSessions} sessions`} />
      </div>

      <h3 className="mb-2 mt-5 text-xs font-medium text-muted">Last 7 days (focus minutes)</h3>
      <div className="flex h-24 items-end gap-2" role="img" aria-label="Focus minutes for the last 7 days">
        {days.map((d, i) => (
          <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-16 w-full items-end">
              <div
                title={`${d.minutes} min`}
                className={`w-full rounded-md transition-all duration-500 ${
                  i === days.length - 1 ? "bg-accent" : "bg-accent/40"
                }`}
                style={{ height: `${Math.max(4, (d.minutes / max) * 100)}%` }}
              />
            </div>
            <span className="text-[10px] text-muted">{d.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
