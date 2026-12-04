import { describe, expect, it } from "vitest";
import { formatMinutes, lastDays, summarize, todayKey } from "./stats";
import type { SessionRecord, Task } from "./types";

const NOW = new Date(2026, 11, 4, 12, 0); // 4 Dec 2026, local time

const session = (date: string, minutes = 25): SessionRecord => ({ id: date + minutes, date, minutes, at: 0 });
const task = (done: boolean, date: string): Task => ({ id: `${done}${date}`, title: "t", done, date, createdAt: 0 });

describe("stats", () => {
  it("todayKey formats local dates", () => {
    expect(todayKey(NOW)).toBe("2026-12-04");
    expect(todayKey(new Date(2026, 0, 9))).toBe("2026-01-09");
  });

  it("summarizes totals and today's numbers", () => {
    const s = summarize(
      [session("2026-12-04"), session("2026-12-04", 50), session("2026-12-03")],
      [task(true, "2026-12-04"), task(false, "2026-12-04"), task(true, "2026-12-01")],
      NOW,
    );
    expect(s.totalSessions).toBe(3);
    expect(s.totalMinutes).toBe(100);
    expect(s.todaySessions).toBe(2);
    expect(s.todayMinutes).toBe(75);
    expect(s.tasksDoneToday).toBe(1);
    expect(s.tasksOpen).toBe(1);
  });

  it("lastDays returns 7 buckets ending today", () => {
    const days = lastDays([session("2026-12-04"), session("2026-12-02", 10)], 7, NOW);
    expect(days).toHaveLength(7);
    expect(days[6].date).toBe("2026-12-04");
    expect(days[6].minutes).toBe(25);
    expect(days[4].minutes).toBe(10);
    expect(days[0].date).toBe("2026-11-28");
  });

  it("formatMinutes", () => {
    expect(formatMinutes(0)).toBe("0m");
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(125)).toBe("2h 5m");
  });
});
