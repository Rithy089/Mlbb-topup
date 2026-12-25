import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { en, type TranslationKey } from "./en";
import { km } from "./km";
import { I18nContext, type I18nContextValue } from "./useI18n";
import type { Locale } from "../types/topup";

const LOCALE_STORAGE_KEY = "khplay_locale_v1";

function readInitialLocale(): Locale {
  if (typeof window === "undefined") return "en";
  const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  return saved === "km" ? "km" : "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    let resolved: Locale = "en";
    setLocaleState((prev) => {
      resolved = prev === "en" ? "km" : "en";
      return resolved;
    });
    return resolved;
  }, []);

  const t = useCallback(
    (key: TranslationKey) => {
      return locale === "km" ? km[key] : en[key];
    },
    [locale]
  );

  const pick = useCallback(
    (enText: string, kmText: string) => {
      return locale === "km" ? kmText : enText;
    },
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t,
      pick,
    }),
    [locale, setLocale, toggleLocale, t, pick]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
