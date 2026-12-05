import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { LANGUAGE_KEY as STORAGE_KEY } from "@/features/preferences/storage";

/**
 * One file per language: ./locales/en.json and ./locales/ar.json.
 * Each top-level key is a namespace (the first argument of useTranslation).
 * To add strings for a page, add a namespace to both files.
 */
import en from "./locales/en.json";
import ar from "./locales/ar.json";

const resources = { en, ar };

export const LANGUAGES = Object.freeze({
  en: { label: "English", dir: "ltr", locale: "en-GB" },
  ar: { label: "العربية", dir: "rtl", locale: "ar-EG" },
});

function readSavedLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved in LANGUAGES ? saved : "en";
  } catch {
    return "en";
  }
}

function applyDocumentLanguage(lang) {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = LANGUAGES[lang]?.dir ?? "ltr";
}

i18n.on("languageChanged", (lang) => {
  applyDocumentLanguage(lang);
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Storage can be unavailable (private mode); the choice just won't persist.
  }
});

i18n.use(initReactI18next).init({
  resources,
  lng: readSavedLanguage(),
  fallbackLng: "en",
  supportedLngs: Object.keys(LANGUAGES),
  defaultNS: "common",
  ns: Object.keys(resources.en ?? {}),
  interpolation: { escapeValue: false },
  returnNull: false,
});

applyDocumentLanguage(i18n.language);

export default i18n;
