"use client";
import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

export const THEME_KEY = "arena-theme";
export type Theme = "dark" | "light";

/** Runs before the page paints, so a bright-theme visitor never sees a dark flash. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t="dark";document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`;

const EVENT = "arena-theme-change";
const read = (): Theme => (typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
const subscribe = (callback: () => void) => {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
};

/** Switches between the dark and bright themes and remembers the choice in this browser. */
export function ThemeToggle({ className }: { className?: string }) {
  // Server and first browser render both use "dark"; the real value is read after the page is up, so the markup always matches.
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as Theme);
  const flip = () => {
    const next: Theme = read() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode: applies for this visit only */ }
    window.dispatchEvent(new Event(EVENT));
  };
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <button type="button" onClick={flip} aria-label={theme === "dark" ? "Switch to the bright theme" : "Switch to the dark theme"}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg text-mist-300 transition hover:bg-ink-800 hover:text-mist-50 ${className ?? ""}`}>
      <Icon aria-hidden className="h-5 w-5" />
    </button>
  );
}
