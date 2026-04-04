// ============================================================================
// components/LanguageSwitcher.tsx — Locale switcher using Next.js router
// ============================================================================
//
// Uses next/router to change locale (Pages Router style)
// Persists in localStorage for future sessions
// Supports: FR / EN / AR with RTL for Arabic

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/router'
import { ChevronDown } from 'lucide-react'

type Locale = 'fr' | 'en' | 'ar'

interface LanguageOption {
  code: Locale
  label: string
  labelFR: string
  flag: string
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'fr', label: 'Français', labelFR: 'Français', flag: '🇫🇷' },
  { code: 'en', label: 'English', labelFR: 'Anglais', flag: '🇬🇧' },
  { code: 'ar', label: 'العربية', labelFR: 'Arabe', flag: '🇸🇦' },
]

export default function LanguageSwitcher() {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isHydrated, setIsHydrated] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const currentLocale = (router.locale || 'fr') as Locale
  const currentOption = LANGUAGE_OPTIONS.find((opt) => opt.code === currentLocale)

  // Hydration check
  useEffect(() => {
    setIsHydrated(true)
  }, [])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Handle locale selection
  const handleSelectLocale = (locale: Locale) => {
    // Store in localStorage for future visits
    if (typeof window !== 'undefined') {
      localStorage.setItem('tenderai-lang', locale)
    }

    // Change locale using Next.js router
    router.push(router.pathname, router.asPath, { locale })
    setIsOpen(false)
  }

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setIsOpen(!isOpen)
    }
  }

  if (!isHydrated) return null

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        aria-label="Language selector"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="flex items-center gap-2 px-3 py-2 rounded-lg transition-colors"
        style={{
          background: isOpen ? 'var(--cream)' : 'transparent',
          color: 'var(--text-primary)',
        }}
        title={`Current language: ${currentOption?.label}`}
      >
        <span className="text-sm font-medium">{currentOption?.flag}</span>
        <span className="hidden sm:inline text-xs font-medium">
          {currentOption?.code.toUpperCase()}
        </span>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          style={{ color: 'var(--text-secondary)' }}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className="absolute end-0 mt-2 w-48 rounded-lg shadow-lg border z-50"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
          role="listbox"
        >
          {LANGUAGE_OPTIONS.map((option) => (
            <button
              key={option.code}
              onClick={() => handleSelectLocale(option.code)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-start transition-colors ${
                currentLocale === option.code ? 'bg-amber-50' : 'hover:bg-gray-50'
              }`}
              style={{
                borderBottom: option.code !== LANGUAGE_OPTIONS[LANGUAGE_OPTIONS.length - 1].code 
                  ? '1px solid var(--border)' 
                  : 'none',
                color: currentLocale === option.code ? 'var(--amber)' : 'var(--text-primary)',
              }}
              role="option"
              aria-selected={currentLocale === option.code}
            >
              <span className="text-lg">{option.flag}</span>
              <div className="flex-1">
                <p className="font-medium text-sm">{option.label}</p>
                <p className="text-xs opacity-50">{option.labelFR}</p>
              </div>
              {currentLocale === option.code && (
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ background: 'var(--amber)' }}
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
