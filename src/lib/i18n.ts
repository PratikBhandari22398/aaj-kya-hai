// English is the source text: screens call t("English sentence") and Hindi is looked up in
// src/lib/hindi.ts. A sentence with no Hindi entry simply stays English, so new screens
// work before they are translated.
import { useCallback } from "react";
import { hindi } from "@/lib/hindi";
import { usePreferences, type Language } from "@/lib/preferences";

export type Translate = (text: string, values?: Record<string, string | number>) => string;

export function translate(
  language: Language,
  text: string,
  values?: Record<string, string | number>,
): string {
  const template = language === "hi" ? (hindi[text] ?? text) : text;
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** Used by pure helpers and tests that have no language to hand. */
export const english: Translate = (text, values) => translate("en", text, values);

export function useT(): Translate {
  const { language } = usePreferences();
  return useCallback((text, values) => translate(language, text, values), [language]);
}
