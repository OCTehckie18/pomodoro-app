import { describe, expect, it } from "vitest";
import { addTask, clearCompleted, deleteTask, toggleTask } from "./tasks";

describe("task management", () => {
  it("adds a trimmed task to the top of the list", () => {
    const a = addTask([], "  Write report  ");
    const b = addTask(a, "Read paper");
    expect(a[0].title).toBe("Write report");
    expect(a[0].done).toBe(false);
    expect(b.map((t) => t.title)).toEqual(["Read paper", "Write report"]);
  });

  it("ignores blank titles", () => {
    expect(addTask([], "   ")).toEqual([]);
  });

  it("gives every task a unique id", () => {
    const list = addTask(addTask([], "a"), "a");
    expect(new Set(list.map((t) => t.id)).size).toBe(2);
  });

  it("stamps the task with the local date", () => {
    const [t] = addTask([], "x", new Date(2026, 0, 5, 10, 0));
    expect(t.date).toBe("2026-01-05");
  });

  it("toggles completion without mutating the original", () => {
    const list = addTask([], "x");
    const toggled = toggleTask(list, list[0].id);
    expect(toggled[0].done).toBe(true);
    expect(list[0].done).toBe(false);
    expect(toggleTask(toggled, list[0].id)[0].done).toBe(false);
  });

  it("deletes a task by id", () => {
    const list = addTask(addTask([], "a"), "b");
    const result = deleteTask(list, list[0].id);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("a");
  });

  it("clears only completed tasks", () => {
    let list = addTask(addTask([], "a"), "b");
    list = toggleTask(list, list[0].id);
    expect(clearCompleted(list).map((t) => t.title)).toEqual(["a"]);
  });
});
