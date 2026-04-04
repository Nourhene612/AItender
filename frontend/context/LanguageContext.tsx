// =============================================================================
// context/LanguageContext.tsx — Contexte de langage global
//
// Fournit à toute l'application :
//   - currentLang  : langage actuel ("fr" | "en" | "ar")
//   - setLanguage()  : change le langage et persiste en localStorage
//   - t(key)  : function to translate UI strings from static dictionary
//
// CARACTÉRISTIQUES :
//   - Synchronisé avec next/router.locale (next-i18next)
//   - Détection du langage du navigateur (fallback: "fr")
//   - Persistance en localStorage (clé: "tenderai_lang")
//   - RTL support automatique pour l'arabe
//   - Synchronisation avec <html dir="rtl"> pour l'arabe
//   - Traduction statique - aucun appel API pour les UI strings
// =============================================================================

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
} from "react";
import { useRouter } from "next/router";
import { t as staticT, Language } from "../lib/translations";

interface LanguageContextType {
  currentLang: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string; // Translation function for UI strings
}

const LanguageContext = createContext<LanguageContextType | null>(null);

// ── Détecter la langue du navigateur ────────────────────────────────────────
function detectBrowserLanguage(): Language {
  if (typeof window === "undefined") return "fr";

  const storedLang = localStorage.getItem("tenderai_lang");
  if (storedLang && ["fr", "en", "ar"].includes(storedLang)) {
    return storedLang as Language;
  }

  const browserLang = navigator.language.split("-")[0].toLowerCase();
  const supportedLangs: Record<string, Language> = {
    fr: "fr",
    en: "en",
    ar: "ar",
  };

  return supportedLangs[browserLang] || "fr";
}

// ── Composant Provider ──────────────────────────────────────────────────────
export function LanguageProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [currentLang, setCurrentLang] = useState<Language>("fr");
  const [isHydrated, setIsHydrated] = useState(false);

  // ── Initialisation au montage ───────────────────────────────────────────
  useEffect(() => {
    const lang = detectBrowserLanguage();
    setCurrentLang(lang);
    applyLanguage(lang);
    setIsHydrated(true);
  }, []);

  // ── Synchroniser avec router.locale (next-i18next) ──────────────────────
  // Quand settings.jsx change la locale via LanguageSwitcher,
  // LanguageContext se synchronise automatiquement
  useEffect(() => {
    if (router.locale && ["fr", "en", "ar"].includes(router.locale)) {
      const routerLang = router.locale as Language;
      if (routerLang !== currentLang) {
        setCurrentLang(routerLang);
        applyLanguage(routerLang);
      }
    }
  }, [router.locale, currentLang]);

  // ── Appliquer le langage : persister et mettre à jour le DOM ────────────
  function applyLanguage(lang: Language): void {
    if (typeof window === "undefined") return;

    // Persister en localStorage
    localStorage.setItem("tenderai_lang", lang);

    // Appliquer RTL pour l'arabe
    if (lang === "ar") {
      document.documentElement.setAttribute("dir", "rtl");
      document.documentElement.setAttribute("lang", "ar");
    } else {
      document.documentElement.removeAttribute("dir");
      document.documentElement.setAttribute("lang", lang);
    }
  }

  // ── Changer le langage ──────────────────────────────────────────────────
  const handleSetLanguage = (lang: Language): void => {
    setCurrentLang(lang);
    applyLanguage(lang);
    // Synchroniser aussi la locale next-i18next si possible
    if (typeof window !== "undefined") {
      router.push(router.pathname, router.asPath, { locale: lang });
    }
  };

  // ── Translation function (with current language bound) ─────────────────
  const translate = useCallback(
    (key: string): string => {
      return staticT(key, currentLang);
    },
    [currentLang]
  );

  // Ne pas rendu jusq'à l'hydratation pour éviter le hydration mismatch
  if (!isHydrated) {
    return <>{children}</>;
  }

  return (
    <LanguageContext.Provider
      value={{
        currentLang,
        setLanguage: handleSetLanguage,
        t: translate,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

// ── Hook pour accéder au contexte ───────────────────────────────────────────
export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}
