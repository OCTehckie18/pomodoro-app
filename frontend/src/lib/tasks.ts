import type { Task } from "./types";
import { todayKey } from "./stats";

let counter = 0;
export function newId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Returns the list with the new task prepended; blank titles are ignored. */
export function addTask(tasks: Task[], title: string, now = new Date()): Task[] {
  const clean = title.trim();
  if (!clean) return tasks;
  const task: Task = {
    id: newId(),
    title: clean.slice(0, 140),
    done: false,
    createdAt: now.getTime(),
    date: todayKey(now),
  };
  return [task, ...tasks];
}

export function toggleTask(tasks: Task[], id: string): Task[] {
  return tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
}

export function deleteTask(tasks: Task[], id: string): Task[] {
  return tasks.filter((t) => t.id !== id);
}

export function clearCompleted(tasks: Task[]): Task[] {
  return tasks.filter((t) => !t.done);
}
