"use client";
import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

export const THEME_KEY = "arena-theme";
export type Theme = "light" | "dark";

/** Runs before the page paints, so a dark-mode visitor never sees a light flash. Light is the default. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="dark"&&t!=="light")t="light";document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","light");}})();`;

const EVENT = "arena-theme-change";
const read = (): Theme => (typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
const subscribe = (callback: () => void) => {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
};

/** Switches between the light and dark versions and remembers the choice in this browser. */
export function ThemeToggle({ className }: { className?: string }) {
  // Server and first browser render both show the light icon; the saved choice is read once the page is up, so the markup always matches.
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const flip = () => {
    const next: Theme = read() === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode: applies for this visit only */ }
    window.dispatchEvent(new Event(EVENT));
  };
  const Icon = theme === "light" ? Moon : Sun;
  return (
    <button type="button" onClick={flip} aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg text-mist-300 transition hover:bg-ink-800 hover:text-mist-50 ${className ?? ""}`}>
      <Icon aria-hidden className="h-5 w-5" />
    </button>
  );
}
