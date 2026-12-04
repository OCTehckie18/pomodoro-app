import type { SessionRecord, Task } from "./types";

/** Local-time date key, e.g. "2026-12-04". */
export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export interface Summary {
  totalSessions: number;
  totalMinutes: number;
  todaySessions: number;
  todayMinutes: number;
  tasksDoneToday: number;
  tasksOpen: number;
}

export function summarize(sessions: SessionRecord[], tasks: Task[], now = new Date()): Summary {
  const today = todayKey(now);
  const todays = sessions.filter((s) => s.date === today);
  return {
    totalSessions: sessions.length,
    totalMinutes: sessions.reduce((n, s) => n + s.minutes, 0),
    todaySessions: todays.length,
    todayMinutes: todays.reduce((n, s) => n + s.minutes, 0),
    tasksDoneToday: tasks.filter((t) => t.done && t.date === today).length,
    tasksOpen: tasks.filter((t) => !t.done).length,
  };
}

export interface DayBucket {
  date: string;
  label: string;
  minutes: number;
}

/** Focus minutes for each of the last `days` days, oldest first. */
export function lastDays(sessions: SessionRecord[], days = 7, now = new Date()): DayBucket[] {
  const buckets: DayBucket[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = todayKey(d);
    buckets.push({
      date: key,
      label: d.toLocaleDateString("en-US", { weekday: "short" }),
      minutes: sessions.filter((s) => s.date === key).reduce((n, s) => n + s.minutes, 0),
    });
  }
  return buckets;
}

export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
