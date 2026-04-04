// ============================================================================
// next-i18next.config.js — Internationalization configuration
// ============================================================================
//
// 🎯 Configuration pour next-i18next (Pages Router)
// Supporte: EN / FR / AR
// Stockage: public/locales/{lang}/common.json
// Détection: localStorage + header Accept-Language

module.exports = {
  i18n: {
    defaultLocale: 'fr',
    locales: ['fr', 'en', 'ar'],
  },
  localePath: './public/locales',
  // En development, recharger les traductions si fichiers modifiés
  reloadOnPrerender: process.env.NODE_ENV === 'development',
  // Tous les namespaces disponibles
  ns: ['common', 'auth', 'dashboard', 'documents', 'users', 'settings', 'errors'],
  defaultNS: 'common',
  // Fallback sur le français si traduction manquante
  fallbackLng: 'fr',
  // Configurer le backend i18next (simpleBackend pour fichiers statiques)
  resources: {},
  interpolation: {
    escapeValue: false, // React est protégé des XSS par défaut
  },
}
