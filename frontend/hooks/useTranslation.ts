// =============================================================================
// hooks/useTranslation.ts — Hook pour traduire du texte
//
// TWO-LAYER APPROACH:
//   1. Static dictionary (instant, no API call)
//   2. API fallback (only for missing keys)
//
// Utilisé pour traduire du contenu dynamique (documents, descriptions, etc.)
// Pour les UI strings, utiliser le contexte directement: const { t } = useLanguage()
// =============================================================================

import { useState, useCallback } from "react";
import { useLanguage } from "../context/LanguageContext";
import { t as staticT, Language, getTranslationKeys } from "../lib/translations";
import api from "../lib/api";

interface TranslateOptions {
  source_lang?: string;
  target_lang?: string;
}

export function useTranslation() {
  const { currentLang } = useLanguage();
  const [loading, setLoading] = useState(false);
  const translationKeys = getTranslationKeys();

  const translate = useCallback(
    async (text: string, options: TranslateOptions = {}): Promise<string> => {
      if (!text || text.trim() === "") {
        return text;
      }

      // ── LAYER 1: Check static dictionary first ─────────────────────────
      // If the text is a known key, return it instantly
      if (translationKeys.includes(text)) {
        return staticT(text, currentLang);
      }

      // ── LAYER 2: Fall back to API for dynamic content ──────────────────
      // Only translate if it's NOT in the static dictionary
      setLoading(true);
      try {
        const response = await api.post("/api/v1/translate/", {
          text,
          source_lang: options.source_lang || "auto",
          target_lang: options.target_lang || currentLang,
        });

        return response.data?.translated_text || text;
      } catch (error) {
        // Erreur silencieuse : retourner le texte original
        console.warn("Translation failed:", error);
        return text;
      } finally {
        setLoading(false);
      }
    },
    [currentLang, translationKeys]
  );

  return { translate, loading };
}
