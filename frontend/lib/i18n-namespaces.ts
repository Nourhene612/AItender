// =============================================================================
// lib/i18n-namespaces.ts — Gestion centralisée des namespaces i18next
//
// RÈGLE IMPORTANTE next-i18next :
// Chaque page doit charger dans serverSideTranslations TOUS les namespaces
// nécessaires pour sa page ET ses composants enfants.
//
// Exemple :
//   - Page dashboard.jsx inclut Sidebar
//   - Sidebar utilise des traductions du namespace 'common'
//   - dashboard.jsx DOIT charger 'dashboard' + 'common' dans serverSideTranslations
//
// Ce fichier centralise la config pour éviter les oublis.
// =============================================================================

// ── Namespaces communs à TOUTES les pages (Sidebar, Header, etc)
export const COMMON_NAMESPACES = ['common', 'settings'];

/**
 * Retourne la liste complète des namespaces pour une page
 *
 * @param pageNamespaces - Tableau des namespaces spécifiques à la page
 * @returns Tableau consolidé avec les namespaces communs + spécifiques
 *
 * Utilisation dans les pages :
 *
 * import { getPageNamespaces } from '../lib/i18n-namespaces'
 *
 * export const getServerSideProps = async ({ locale }) => ({
 *   props: {
 *     ...(await serverSideTranslations(locale ?? 'fr',
 *       getPageNamespaces('dashboard')  // ajoute 'common' + 'settings' auto
 *     ))
 *   },
 * })
 */
export function getPageNamespaces(...pageNamespaces: string[]): string[] {
  return [
    ...COMMON_NAMESPACES,
    ...pageNamespaces,
  ];
}

/**
 * Variantes pour les pages les plus communes
 * (raccourcis pour éviter d'avoir à passer les namespaces manuellement)
 */
export const PAGE_NAMESPACES = {
  DASHBOARD: ['dashboard'],
  DOCUMENTS: ['documents'],
  USERS: ['users'],
  ROLES: ['roles'],
  AUDIT: ['audit'],
  SETTINGS: ['settings'],
  UPLOAD: ['upload'],
  LOGIN: ['login'],
};

/**
 * Shortcut pour pages avec namespaces multiples
 *
 * Utilisation :
 * getPageNamespaces(...PAGE_NAMESPACES.DOCUMENTS, ...PAGE_NAMESPACES.UPLOAD)
 */
