import { useState, type FormEvent } from "react";
import type { Task } from "../lib/types";

interface Props {
  tasks: Task[];
  onAdd: (title: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onClearCompleted: () => void;
}

export default function TaskList({ tasks, onAdd, onToggle, onDelete, onClearCompleted }: Props) {
  const [title, setTitle] = useState("");
  const doneCount = tasks.filter((t) => t.done).length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(title);
    setTitle("");
  };

  return (
    <section className="card" aria-label="Tasks">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Today&apos;s tasks</h2>
        <span className="text-xs text-muted">
          {doneCount}/{tasks.length} done
        </span>
      </div>

      <form onSubmit={submit} className="flex gap-2">
        <input
          className="field"
          placeholder="What are you working on?"
          aria-label="New task"
          value={title}
          maxLength={140}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="btn-primary" type="submit" disabled={!title.trim()}>
          Add
        </button>
      </form>

      <ul className="mt-3 space-y-1.5">
        {tasks.length === 0 && <li className="py-6 text-center text-sm text-muted">No tasks yet. Add your first one.</li>}
        {tasks.map((t) => (
          <li
            key={t.id}
            className="pop-in group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-line/40"
          >
            <input
              type="checkbox"
              id={`task-${t.id}`}
              className="h-4 w-4 shrink-0 cursor-pointer accent-[rgb(var(--accent))]"
              checked={t.done}
              onChange={() => onToggle(t.id)}
            />
            <label
              htmlFor={`task-${t.id}`}
              className={`flex-1 cursor-pointer break-words text-sm transition-colors ${
                t.done ? "text-muted line-through" : ""
              }`}
            >
              {t.title}
            </label>
            <button
              onClick={() => onDelete(t.id)}
              aria-label={`Delete task ${t.title}`}
              className="rounded-md px-2 text-muted opacity-60 transition hover:text-red-500 focus-visible:opacity-100 group-hover:opacity-100"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      {doneCount > 0 && (
        <button className="mt-3 text-xs text-muted underline-offset-2 hover:underline" onClick={onClearCompleted}>
          Clear completed
        </button>
      )}
    </section>
  );
}
