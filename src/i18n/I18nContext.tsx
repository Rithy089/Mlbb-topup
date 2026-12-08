import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { en, type TranslationKey } from "./en";
import { km } from "./km";
import { I18nContext, type I18nContextValue } from "./useI18n";
import type { CurrencyDisplayMode, Locale } from "../types/topup";

const LOCALE_STORAGE_KEY = "khplay_locale_v1";
const CURRENCY_STORAGE_KEY = "khplay_currency_mode_v1";

function readInitialLocale(): Locale {
  if (typeof window === "undefined") return "en";
  const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  return saved === "km" ? "km" : "en";
}

function readInitialCurrencyMode(): CurrencyDisplayMode {
  if (typeof window === "undefined") return "dual";
  const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
  if (saved === "usd" || saved === "khr" || saved === "dual") {
    return saved;
  }
  return "dual";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);
  const [currencyMode, setCurrencyModeState] = useState<CurrencyDisplayMode>(
    readInitialCurrencyMode
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  }, [locale]);

  useEffect(() => {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, currencyMode);
  }, [currencyMode]);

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

  const setCurrencyMode = useCallback((mode: CurrencyDisplayMode) => {
    setCurrencyModeState(mode);
  }, []);

  const cycleCurrencyMode = useCallback(() => {
    setCurrencyModeState((prev) =>
      prev === "dual" ? "usd" : prev === "usd" ? "khr" : "dual"
    );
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
      currencyMode,
      setCurrencyMode,
      cycleCurrencyMode,
      t,
      pick,
    }),
    [locale, setLocale, toggleLocale, currencyMode, setCurrencyMode, cycleCurrencyMode, t, pick]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
