"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import en from "@/i18n/en";
import te from "@/i18n/te";

type A11y = { large: boolean; contrast: boolean };
type Ctx = {
  lang: "en" | "te";
  setLang: (l: "en" | "te", persist?: boolean) => void;
  a11y: A11y;
  setA11y: (a: A11y) => void;
};
const AppCtx = createContext<Ctx>({ lang: "en", setLang: () => {}, a11y: { large: false, contrast: false }, setA11y: () => {} });
export const useApp = () => useContext(AppCtx);

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

export default function Providers({ children, initialLang, initialA11y }: { children: ReactNode; initialLang: "en" | "te"; initialA11y: A11y }) {
  const [lang, setLangState] = useState<"en" | "te">(initialLang);
  const [a11y, setA11yState] = useState<A11y>(initialA11y);

  const i18n = useMemo(() => {
    const inst = createInstance();
    inst.use(initReactI18next).init({
      lng: initialLang,
      fallbackLng: "en",
      resources: { en: { translation: en }, te: { translation: te } },
      interpolation: { escapeValue: false },
      react: { useSuspense: false },
    });
    return inst;
  }, [initialLang]);

  const setLang = useCallback(
    (l: "en" | "te", persist = true) => {
      setLangState(l);
      i18n.changeLanguage(l);
      setCookie("lang", l);
      document.documentElement.lang = l;
      if (persist) {
        // Persist to the account if signed in (ignored silently for visitors).
        fetch("/api/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile: { language: l } }) }).catch(() => {});
      }
    },
    [i18n],
  );

  const setA11y = useCallback((a: A11y) => {
    setA11yState(a);
    setCookie("a11y", `${a.large ? "L" : ""}${a.contrast ? "C" : ""}` || "-");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("a11y-large", a11y.large);
    document.documentElement.classList.toggle("a11y-contrast", a11y.contrast);
  }, [a11y]);

  return (
    <AppCtx.Provider value={{ lang, setLang, a11y, setA11y }}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </AppCtx.Provider>
  );
}
