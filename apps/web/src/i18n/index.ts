import i18next, { type i18n } from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import he from "./locales/he.json";

// Languages: Hebrew (default, RTL), English (LTR), and the pseudo-locale "qps" used by tests (TC-SET-001):
// every catalog string comes back wrapped as "[!!text!!]", so unmarked visible text is a defect.
export const LANGUAGES = ["he", "en", "qps"] as const;
export type Language = (typeof LANGUAGES)[number];
export type Direction = "rtl" | "ltr";

export function directionOf(language: Language): Direction {
  return language === "en" ? "ltr" : "rtl";
}

/** The stored direction setting: `auto` follows the language (FR-SET-02). */
export const DIRECTION_SETTINGS = ["auto", "rtl", "ltr"] as const;
export type DirectionSetting = (typeof DIRECTION_SETTINGS)[number];

export function resolveDirection(language: Language, setting: DirectionSetting): Direction {
  return setting === "auto" ? directionOf(language) : setting;
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

export function createI18n(language: Language): i18n {
  const instance = i18next.createInstance();
  instance.use(initReactI18next).use({
    type: "postProcessor",
    name: "pseudo",
    process: (value: string) => (instance.language === "qps" ? `[!!${value}!!]` : value),
  });
  void instance.init({
    lng: language,
    fallbackLng: { qps: ["he"], default: ["he"] },
    resources: { he: { translation: he }, en: { translation: en } },
    postProcess: ["pseudo"],
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  return instance;
}
