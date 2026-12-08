import { createContext, useContext } from "react";
import type { TranslationKey } from "./en";
import type { CurrencyDisplayMode, Locale } from "../types/topup";

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => Locale;
  currencyMode: CurrencyDisplayMode;
  setCurrencyMode: (mode: CurrencyDisplayMode) => void;
  cycleCurrencyMode: () => void;
  t: (key: TranslationKey) => string;
  pick: (enText: string, kmText: string) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
