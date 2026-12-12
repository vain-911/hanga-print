"use client";

import { useSyncExternalStore } from "react";

const themeChanged = "hangaprint-theme-changed";
const storageKey = "hangaprint-theme";

function subscribe(notify: () => void) {
  window.addEventListener(themeChanged, notify);
  return () => window.removeEventListener(themeChanged, notify);
}

function isDark() {
  return document.documentElement.dataset.theme === "dark";
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);

  function toggleTheme() {
    const value = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = value;
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      // The current page can still change theme when storage is unavailable.
    }
    window.dispatchEvent(new Event(themeChanged));
  }

  return (
    <button type="button" role="switch" aria-checked={dark} onClick={toggleTheme}
      className="flex min-h-11 w-full items-center justify-between gap-5 rounded-xl px-2 py-2 text-left font-medium text-ink hover:bg-ivory">
      Dark mode
      <span aria-hidden="true" className={`flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 ${dark ? "justify-end border-primary-button bg-primary-button" : "border-outline bg-ivory"}`}>
        <span className={`h-4 w-4 rounded-full ${dark ? "bg-white" : "bg-slate"}`} />
      </span>
    </button>
  );
}
