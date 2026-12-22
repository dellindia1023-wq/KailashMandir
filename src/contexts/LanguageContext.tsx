import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { en } from "@/translations/en";
import { hi } from "@/translations/hi";

export type Language = "en" | "hi";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  isHindi: boolean;
}

const translations: Record<Language, Record<string, any>> = { en, hi };

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  t: (key: string) => key,
  isHindi: false,
});

declare global {
  interface Window {
    google?: any;
    __kmGoogleTranslateInit?: () => void;
  }
}

function setGoogleTranslateCookie(lang: Language) {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const host = window.location.hostname;
  if (lang === "hi") {
    document.cookie = "googtrans=/en/hi; path=/; max-age=31536000; SameSite=Lax";
    if (host && host.includes(".") && host !== "127.0.0.1") {
      document.cookie = `googtrans=/en/hi; domain=.${host}; path=/; max-age=31536000; SameSite=Lax`;
    }
  } else {
    document.cookie = "googtrans=/en/en; path=/; max-age=31536000; SameSite=Lax";
    document.cookie = "googtrans=; path=/; max-age=0";
    if (host && host.includes(".") && host !== "127.0.0.1") {
      document.cookie = `googtrans=/en/en; domain=.${host}; path=/; max-age=31536000; SameSite=Lax`;
      document.cookie = `googtrans=; domain=.${host}; path=/; max-age=0`;
    }
  }
}

function triggerGoogleTranslateCombo(lang: Language): boolean {
  if (typeof document === "undefined") return false;
  const combo = document.querySelector<HTMLSelectElement>("select.goog-te-combo");
  if (!combo) return false;
  const targetVal = lang === "hi" ? "hi" : "en";
  if (combo.value !== targetVal) {
    combo.value = targetVal;
    combo.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (lang === "en") {
    combo.value = "";
    combo.dispatchEvent(new Event("change", { bubbles: true }));
  }
  return true;
}

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem("temple-lang");
      return (saved === "hi" ? "hi" : "en") as Language;
    } catch {
      return "en";
    }
  });

  // Load Google Website Translator once cleanly (skip under Vitest / SSR)
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (window.location.hostname.includes("vitest") || navigator.webdriver) return;

    document.documentElement.lang = language;
    setGoogleTranslateCookie(language);

    if (!document.getElementById("google_translate_element")) {
      const hostDiv = document.createElement("div");
      hostDiv.id = "google_translate_element";
      hostDiv.setAttribute("aria-hidden", "true");
      hostDiv.className =
        "fixed -left-[9999px] top-0 w-px h-px overflow-hidden opacity-0 pointer-events-none";
      document.body.appendChild(hostDiv);
    }

    const initWidget = () => {
      try {
        if (!window.google?.translate?.TranslateElement) return;
        const container = document.getElementById("google_translate_element");
        if (container && container.childElementCount === 0) {
          new window.google.translate.TranslateElement(
            {
              pageLanguage: "en",
              includedLanguages: "en,hi",
              autoDisplay: false,
            },
            "google_translate_element"
          );
        }
        const savedLang = (localStorage.getItem("temple-lang") === "hi" ? "hi" : "en") as Language;
        if (savedLang === "hi") {
          window.setTimeout(() => {
            triggerGoogleTranslateCombo("hi");
          }, 250);
        }
      } catch {
        // Silent fallback when Google Translate script is blocked offline
      }
    };

    window.__kmGoogleTranslateInit = initWidget;

    if (window.google?.translate?.TranslateElement) {
      initWidget();
    } else if (!document.getElementById("km-google-translate-script")) {
      const script = document.createElement("script");
      script.id = "km-google-translate-script";
      script.src =
        "https://translate.google.com/translate_a/element.js?cb=__kmGoogleTranslateInit";
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem("temple-lang", lang);
    } catch {
      // ignore
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
    setGoogleTranslateCookie(lang);

    // Apply immediately to live DOM via Google Translate combo box (retry briefly if still mounting)
    if (!triggerGoogleTranslateCombo(lang) && typeof window !== "undefined") {
      let tries = 0;
      const timer = window.setInterval(() => {
        tries += 1;
        if (triggerGoogleTranslateCombo(lang) || tries >= 25) {
          window.clearInterval(timer);
        }
      }, 150);
    }
  }, []);

  const t = useCallback(
    (key: string): string => {
      const keys = key.split(".");
      let value: any = translations[language];
      for (const k of keys) {
        value = value?.[k];
        if (value === undefined) {
          let fallback: any = translations.en;
          for (const fk of keys) fallback = fallback?.[fk];
          return typeof fallback === "string" ? fallback : key;
        }
      }
      return typeof value === "string" ? value : key;
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, isHindi: language === "hi" }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
