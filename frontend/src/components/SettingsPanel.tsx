import { useState } from "react";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../lib/timer";
import type { Settings } from "../lib/types";

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
}

const NUMBER_FIELDS: { key: "focus" | "short" | "long" | "longEvery"; label: string; unit: string }[] = [
  { key: "focus", label: "Focus", unit: "min" },
  { key: "short", label: "Short break", unit: "min" },
  { key: "long", label: "Long break", unit: "min" },
  { key: "longEvery", label: "Long break every", unit: "sessions" },
];

export default function SettingsPanel({ settings, onChange }: Props) {
  const [open, setOpen] = useState(false);

  const setNumber = (key: keyof Settings, raw: string) => {
    if (raw === "") return;
    onChange(sanitizeSettings({ ...settings, [key]: Number(raw) }));
  };

  return (
    <section className="card" aria-label="Timer settings">
      <button
        className="flex w-full items-center justify-between text-left text-sm font-semibold"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        Timer settings
        <span className={`text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`}>▾</span>
      </button>

      {open && (
        <div className="pop-in mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {NUMBER_FIELDS.map((f) => (
              <label key={f.key} className="text-xs text-muted">
                {f.label} ({f.unit})
                <input
                  type="number"
                  min={1}
                  className="field mt-1 text-ink"
                  value={settings[f.key]}
                  onChange={(e) => setNumber(f.key, e.target.value)}
                />
              </label>
            ))}
          </div>

          <label className="flex items-center justify-between text-sm">
            Auto-start next session
            <input
              type="checkbox"
              className="h-4 w-4 accent-[rgb(var(--accent))]"
              checked={settings.autoStart}
              onChange={(e) => onChange({ ...settings, autoStart: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between text-sm">
            Sound notification
            <input
              type="checkbox"
              className="h-4 w-4 accent-[rgb(var(--accent))]"
              checked={settings.sound}
              onChange={(e) => onChange({ ...settings, sound: e.target.checked })}
            />
          </label>

          <button className="btn-ghost w-full" onClick={() => onChange(DEFAULT_SETTINGS)}>
            Restore defaults
          </button>
        </div>
      )}
    </section>
  );
}
