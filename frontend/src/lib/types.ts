export type Mode = "focus" | "short" | "long";
export type Status = "idle" | "running" | "paused";

/** All durations are in minutes. */
export interface Settings {
  focus: number;
  short: number;
  long: number;
  /** A long break happens after this many focus sessions. */
  longEvery: number;
  autoStart: boolean;
  sound: boolean;
}

export interface SessionRecord {
  id: string;
  /** Local date, YYYY-MM-DD */
  date: string;
  minutes: number;
  at: number;
}

export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  /** Local date the task was created for, YYYY-MM-DD */
  date: string;
}
