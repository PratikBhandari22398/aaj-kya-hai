// Theme and language choices, kept on the device and shared by every screen.
import { useSyncExternalStore } from "react";

export const themes = ["system", "light", "dark"] as const;
export type Theme = (typeof themes)[number];
export const languages = ["en", "hi"] as const;
export type Language = (typeof languages)[number];

export const THEME_KEY = "aaj-kya-hai.theme";
const LANGUAGE_KEY = "aaj-kya-hai.lang";

interface Preferences {
  theme: Theme;
  language: Language;
}
const defaults: Preferences = { theme: "system", language: "en" };
let current: Preferences = defaults;
let loaded = false;
const listeners = new Set<() => void>();

function read(): Preferences {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    try {
      const theme = window.localStorage.getItem(THEME_KEY);
      const language = window.localStorage.getItem(LANGUAGE_KEY);
      current = {
        theme: themes.find((item) => item === theme) ?? "system",
        language: languages.find((item) => item === language) ?? "en",
      };
    } catch {
      current = defaults;
    }
  }
  return current;
}

function prefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Puts the chosen look and language on the page itself. */
export function applyPreferences(): void {
  const { theme, language } = read();
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark" || (theme === "system" && prefersDark()));
  root.lang = language;
}

function update(patch: Partial<Preferences>): void {
  current = { ...read(), ...patch };
  try {
    window.localStorage.setItem(THEME_KEY, current.theme);
    window.localStorage.setItem(LANGUAGE_KEY, current.language);
  } catch {
    // Private browsing can refuse storage; the choice still holds for this visit.
  }
  applyPreferences();
  listeners.forEach((listener) => listener());
}
export const setTheme = (theme: Theme) => update({ theme });
export const setLanguage = (language: Language) => update({ language });

function subscribe(listener: () => void) {
  listeners.add(listener);
  // "System" follows the device, so repaint when the device switches light and dark.
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", applyPreferences);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", applyPreferences);
  };
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, read, () => defaults);
}

/** Runs before the page paints so a dark-mode visitor never sees a light flash. */
export const themeBootScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
