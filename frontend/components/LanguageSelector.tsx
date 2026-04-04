// =============================================================================
// components/LanguageSelector.tsx — Sélecteur de langue
//
// Affiche un dropdown avec 3 options : 🇫🇷 FR / 🇬🇧 EN / 🇸🇦 AR
// Style : matching le Header avec icônes lucide-react
// RTL support : applique dir="rtl" automatiquement pour l'arabe
// Accessibility : clavier navigable, aria-label
// =============================================================================

import { useState, useRef, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";
import { ChevronDown } from "lucide-react";

type Language = "fr" | "en" | "ar";

interface LanguageOption {
  code: Language;
  label: string;
  flag: string;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "ar", label: "العربية", flag: "🇸🇦" },
];

export default function LanguageSelector() {
  const { currentLang, setLanguage } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentOption = LANGUAGE_OPTIONS.find((opt) => opt.code === currentLang);

  // ── Fermer le dropdown quand on clique en dehors ─────────────────────────
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // ── Gérer la sélection d'une langue ─────────────────────────────────────
  const handleSelectLanguage = (lang: Language) => {
    setLanguage(lang);
    setIsOpen(false);
  };

  // ── Gérer la navigation au clavier (Échap, Entrée, Flèches) ─────────────
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Escape") {
      setIsOpen(false);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setIsOpen(!isOpen);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* ── Bouton toggle ──────────────────────────────────────────────────── */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        aria-label="Language selector"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="flex items-center gap-2 px-3 py-2 rounded-lg transition-colors hover:bg-brand-light"
        style={{
          background: isOpen ? "var(--cream)" : "transparent",
          color: "var(--text-primary)",
        }}
        title={`Current language: ${currentOption?.label}`}
      >
        <span className="text-sm font-medium">{currentOption?.flag}</span>
        <span className="hidden sm:inline text-xs font-medium">
          {currentOption?.code.toUpperCase()}
        </span>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          style={{ color: "var(--text-secondary)" }}
        />
      </button>

      {/* ── Dropdown menu ──────────────────────────────────────────────────── */}
      {isOpen && (
        <div
          className="absolute end-0 mt-2 w-48 rounded-lg border shadow-lg z-50"
          style={{
            background: "white",
            borderColor: "var(--border)",
            boxShadow:
              "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
          }}
          role="listbox"
        >
          {LANGUAGE_OPTIONS.map((option, index) => (
            <button
              key={option.code}
              onClick={() => handleSelectLanguage(option.code)}
              role="option"
              aria-selected={currentLang === option.code}
              className={`w-full text-start px-4 py-3 flex items-center gap-3 transition-colors ${
                index !== LANGUAGE_OPTIONS.length - 1 ? "border-b" : ""
              }`}
              style={{
                borderBottomColor: "var(--border)",
                background:
                  currentLang === option.code ? "var(--cream)" : "white",
                color: "var(--text-primary)",
              }}
            >
              <span className="text-lg">{option.flag}</span>
              <div className="flex-1">
                <div className="text-sm font-medium">{option.label}</div>
                <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  {option.code.toUpperCase()}
                </div>
              </div>
              {currentLang === option.code && (
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ background: "var(--amber)" }}
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
