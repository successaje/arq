import { Monitor, Moon, Sun } from "lucide-react";
import { type ThemePref, useTheme } from "../lib/theme";
import styles from "./ThemeToggle.module.css";

/** One-tap light/dark switch for headers. */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolved, toggle } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className={[styles.toggle, className].filter(Boolean).join(" ")}
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      data-theme-now={resolved}
    >
      <Sun size={17} aria-hidden className={styles.sun} />
      <Moon size={17} aria-hidden className={styles.moon} />
    </button>
  );
}

const OPTIONS: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/** System / light / dark, for footers and settings. */
export function ThemeSwitch() {
  const { pref, setPref } = useTheme();
  return (
    <div className={styles.switch} role="radiogroup" aria-label="Theme">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={pref === value}
          className={styles.option}
          onClick={() => setPref(value)}
          title={label}
        >
          <Icon size={14} aria-hidden />
          <span className="visually-hidden">{label}</span>
        </button>
      ))}
    </div>
  );
}
