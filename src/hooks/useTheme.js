import { useSyncExternalStore } from "react";

const KEY = "real-engineer-theme";
const listeners = new Set();

function read() {
  try {
    return window.localStorage.getItem(KEY) === "dark";
  } catch {
    return false;
  }
}

let isDark = typeof window === "undefined" ? false : read();

function apply() {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("theme-dark", isDark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", isDark ? "#1c1f26" : "#faf9f6");
}

apply();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Shared across every page so toggling in one header updates the whole app.
export default function useTheme() {
  const isDarkMode = useSyncExternalStore(subscribe, () => isDark, () => false);

  function toggleTheme() {
    isDark = !isDark;
    try {
      window.localStorage.setItem(KEY, isDark ? "dark" : "light");
    } catch {
      // Storage can be unavailable (private mode); the toggle still works for this visit.
    }
    apply();
    listeners.forEach((listener) => listener());
  }

  return { isDarkMode, toggleTheme };
}
