import { useCallback, useEffect, useMemo, useState } from "react";
import SettingsPanel from "./components/SettingsPanel";
import StatsPanel from "./components/StatsPanel";
import TaskList from "./components/TaskList";
import TimerCard from "./components/TimerCard";
import { MODE_LABEL, useTimer } from "./hooks/useTimer";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { playChime, reportSession, requestNotificationPermission, showBrowserNotification } from "./lib/notify";
import { summarize, todayKey } from "./lib/stats";
import { addTask, clearCompleted, deleteTask, newId, toggleTask } from "./lib/tasks";
import { DEFAULT_SETTINGS } from "./lib/timer";
import type { Mode, SessionRecord, Settings, Task } from "./lib/types";

type Theme = "light" | "dark";

export default function App() {
  const [settings, setSettings] = useLocalStorage<Settings>("settings", DEFAULT_SETTINGS);
  const [tasks, setTasks] = useLocalStorage<Task[]>("tasks", []);
  const [sessions, setSessions] = useLocalStorage<SessionRecord[]>("sessions", []);
  const [theme, setTheme] = useLocalStorage<Theme | null>("theme", null);
  const [banner, setBanner] = useState<string | null>(null);

  const isDark = theme ? theme === "dark" : window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  useEffect(() => {
    document.documentElement.classList.toggle("dark", !!isDark);
  }, [isDark]);

  const handleFinish = useCallback(
    (finished: Mode) => {
      const next = finished === "focus" ? "Time for a break." : "Back to focus.";
      const msg = `${MODE_LABEL[finished]} complete. ${next}`;
      if (finished === "focus") {
        const record: SessionRecord = {
          id: newId(),
          date: todayKey(),
          minutes: settings.focus,
          at: Date.now(),
        };
        setSessions((s) => [...s, record]);
        reportSession(settings.focus);
      }
      setBanner(msg);
      if (settings.sound) playChime();
      showBrowserNotification("FocusFlow", msg);
    },
    [settings.focus, settings.sound, setSessions],
  );

  const timer = useTimer(settings, handleFinish);

  useEffect(() => {
    if (!banner) return;
    const id = setTimeout(() => setBanner(null), 8000);
    return () => clearTimeout(id);
  }, [banner]);

  const summary = useMemo(() => summarize(sessions, tasks), [sessions, tasks]);

  const start = () => {
    void requestNotificationPermission();
    timer.start();
  };

  return (
    <div data-mode={timer.state.mode} className="min-h-screen">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <header className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/15 transition-colors duration-300">
              <span className="h-3.5 w-3.5 rounded-full border-2 border-accent" />
            </span>
            <span className="text-lg font-semibold tracking-tight">FocusFlow</span>
          </div>
          <button
            className="btn-ghost"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
          >
            {isDark ? "☀ Light" : "☾ Dark"}
          </button>
        </header>

        {banner && (
          <div
            role="status"
            className="pop-in mb-6 flex items-center justify-between rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm font-medium text-accent"
          >
            <span>🔔 {banner}</span>
            <button onClick={() => setBanner(null)} aria-label="Dismiss notification" className="px-2">
              ✕
            </button>
          </div>
        )}

        <main className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
          <div className="space-y-6">
            <TimerCard
              state={timer.state}
              onStart={start}
              onPause={timer.pause}
              onResume={timer.resume}
              onReset={timer.reset}
              onSkip={timer.skip}
              onSetMode={timer.setMode}
            />
            <SettingsPanel settings={settings} onChange={setSettings} />
          </div>
          <div className="space-y-6">
            <StatsPanel summary={summary} sessions={sessions} />
            <TaskList
              tasks={tasks}
              onAdd={(t) => setTasks((all) => addTask(all, t))}
              onToggle={(id) => setTasks((all) => toggleTask(all, id))}
              onDelete={(id) => setTasks((all) => deleteTask(all, id))}
              onClearCompleted={() => setTasks((all) => clearCompleted(all))}
            />
          </div>
        </main>

        <footer className="mt-10 text-center text-xs text-muted">FocusFlow · built to demonstrate a DevOps pipeline</footer>
      </div>
    </div>
  );
}
