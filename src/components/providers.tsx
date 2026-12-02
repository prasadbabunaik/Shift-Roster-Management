"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { translate, type Lang } from "@/lib/i18n";

const STORAGE_KEY = "srm_lang";
type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: string) => string };
const LanguageContext = createContext<Ctx | null>(null);

export function Providers({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "hi" || saved === "en") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {}
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
      document.documentElement.lang = l;
    } catch {}
  }, []);
  const t = useCallback((k: string) => translate(lang, k), [lang]);
  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
      <Toaster richColors position="top-right" closeButton />
    </LanguageContext.Provider>
  );
}

export function useLanguage(): Ctx {
  return useContext(LanguageContext) ?? { lang: "en", setLang: () => {}, t: (k) => k };
}
