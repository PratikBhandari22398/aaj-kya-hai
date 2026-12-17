import { Languages, Monitor, Moon, Sun } from "lucide-react";
import { useT } from "@/lib/i18n";
import { setLanguage, setTheme, usePreferences, type Theme } from "@/lib/preferences";

const themeIcons = { system: Monitor, light: Sun, dark: Moon };
const themeLabels: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };

/** Dark mode and Hindi/English switches. */
export function Preferences() {
  const t = useT();
  const { theme, language } = usePreferences();
  return (
    <div className="preferences">
      <div className="view-toggle" role="group" aria-label={t("Appearance")}>
        {(["system", "light", "dark"] as const).map((option) => {
          const Icon = themeIcons[option];
          return (
            <button
              key={option}
              type="button"
              aria-pressed={theme === option}
              onClick={() => setTheme(option)}
            >
              <Icon size={15} /> {t(themeLabels[option])}
            </button>
          );
        })}
      </div>
      <div className="view-toggle" role="group" aria-label={t("Language")}>
        <button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>
          <Languages size={15} /> English
        </button>
        <button
          type="button"
          lang="hi"
          aria-pressed={language === "hi"}
          onClick={() => setLanguage("hi")}
        >
          हिंदी
        </button>
      </div>
    </div>
  );
}
