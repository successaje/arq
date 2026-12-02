/**
 * Theme preference: follow the system, or force light/dark.
 * Applied as [data-theme] on <html>; tokens.css turns that into `color-scheme`.
 * index.html applies a saved choice before first paint so there is no flash.
 */
import { useCallback, useSyncExternalStore } from "react";

export type ThemePref = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

const KEY = "arq.theme";
const listeners = new Set<() => void>();
const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : undefined;

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

let pref: ThemePref = typeof window !== "undefined" ? read() : "system";

function resolved(): ResolvedTheme {
  if (pref !== "system") return pref;
  return media?.matches ? "dark" : "light";
}

function apply() {
  const root = document.documentElement;
  if (pref === "system") delete root.dataset.theme;
  else root.dataset.theme = pref;
  // Keep the browser chrome (mobile address bar) in step with the page.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const forScheme = meta.media.includes("dark") ? "dark" : "light";
    meta.content = (pref === "system" ? forScheme : pref) === "dark" ? "#100f0d" : "#f6f4ef";
  }
}

export function setThemePref(next: ThemePref) {
  pref = next;
  try {
    if (next === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    /* private mode: the choice lasts for this visit */
  }
  apply();
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  media?.addEventListener("change", cb);
  return () => {
    listeners.delete(cb);
    media?.removeEventListener("change", cb);
  };
}

const snapshot = () => `${pref}:${resolved()}`;

export function useTheme() {
  const snap = useSyncExternalStore(subscribe, snapshot, () => "system:light");
  const [p, r] = snap.split(":") as [ThemePref, ResolvedTheme];
  const toggle = useCallback(() => setThemePref(resolved() === "dark" ? "light" : "dark"), []);
  return { pref: p, resolved: r, setPref: setThemePref, toggle };
}
