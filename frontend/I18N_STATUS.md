# État i18n TenderAI — Session 1

## ✅ Complété

### Infrastructure (16 pages configurées)
- **Hooks i18n** : Tous les pages ont `useTranslation(['namespace', 'common'])`
- **Exports** : 
  - Pages protégées (8) : `getServerSideProps` (dashboard, documents/*, users, roles, audit, upload, settings/*)
  - Pages publiques (6) : `getStaticProps` (login, 2fa-login, index, 401, 403, 404)

### JSON Structure (21 fichiers FR/EN/AR — 7 namespaces)
- ✅ **auth.json** : login + 2fa sections (20+ keys)
- ✅ **dashboard.json** : statistics, table, actions, messages (extended)
- ✅ **documents.json** : statuses (uploaded, processing, indexed, completed, error), actions (view, download, delete, preview)
- ✅ **users.json** : roles (superadmin, admin, manager, analyst, contributor, viewer), statuses (active, inactive, pending, disabled)
- ✅ **common.json** : navigation, buttons, common messages
- ✅ **errors.json** : validation, auth, server, operations
- ✅ **settings.json** : (structure prepared)

### RTL & Locale Management
- ✅ `_app.jsx` : `document.documentElement.dir` dynamique (ltr/rtl)
- ✅ LanguageSwitcher : localStorage persistence + router.push avec locale
- ✅ LanguageContext : détection navigateur + fallback FR

### Pages Entièrement Traduites
1. **pages/login.jsx**
   - 13 hardcoded strings → t() calls
   - Namespaces : ['auth', 'errors', 'common']
   - Export : getStaticProps

2. **pages/2fa-login.jsx**
   - 8+ hardcoded strings → t() calls
   - auth.json expanded avec 2fa section (heading, description, code_subtitle, etc.)
   - Namespaces : ['auth', 'errors', 'common']
   - Export : getStaticProps

3. **pages/dashboard.jsx**
   - StatusBadge : status labels via `t('documents:statuses.*')`
   - Error message : `t('messages.load_error')`
   - Table headers, stat labels déjà via t()
   - Namespaces : ['dashboard', 'common']
   - Export : getServerSideProps

---

## ⏳ Restant (26 occurrences hardcodées identifiées)

### 1. documents/index.jsx
**Statuts à traduire :**
```
- "Complété" → t('documents:statuses.completed')
- "En cours" → t('documents:statuses.processing')
- "Indexés" → t('documents:statuses.indexed')
```

**Filtres/Onglets à traduire :**
```javascript
// Lines ~114-116 :
{ key: "completed",  label: "Complétés" },
{ key: "processing", label: "En cours" },
{ key: "indexed",    label: "Indexés" },
```

**Messages erreur :**
```
- "Impossible de charger les documents." → t('messages.load_error_documents')
- "Impossible de supprimer le document" → t('messages.delete_error')
- "Aucun document trouvé" → t('documents:no_documents_found')
- "Essayez de modifier vos filtres." → t('documents:try_modifying_filters')
```

### 2. documents/[id].jsx
**Statuts du document :**
```javascript
const STATUS_CONFIG = {
  completed:  { label: "Complété", ... },
  processing: { label: "En cours", ... },
  uploaded:   { label: "Uploadé", ... },
  indexed:    { label: "Indexé", ... },
  error:      { label: "Erreur", ... },
};
```

**Labels du modal de suppression :**
```
- "Supprimer le document"
- "Cette action est réversible par un administrateur."
- "Raison de la suppression (optionnel)"
- "Annuler" / "Confirmer la suppression"
```

### 3. users.jsx
**Statuts utilisateur :**
```
- "Actif" → t('users:statuses.active')
- "Inactif" → t('users:statuses.inactive')
- "En attente" → t('users:statuses.pending')
- "Désactivé" → t('users:statuses.disabled')
```

**Rôles :**
```
- "Admin" → t('users:roles.admin')
- "Manager" → t('users:roles.manager')
- "Analyst" → t('users:roles.analyst')
- (etc. — clés déjà dans users.json)
```

### 4. roles.jsx
**Labels colonnes + rôles**
- Mêmes rôles que users.jsx
- Statuts si applicables

### 5. audit.jsx
**Colonnes :**
```
- "Date" → t('common:columns.date')
- "Action" → t('audit:columns.action')
- "Utilisateur" → t('audit:columns.user')
- "IP" → t('audit:columns.ip')
```

**Types d'actions :**
```
CREATE, UPDATE, DELETE, LOGIN, LOGOUT, VIEW, etc.
```

### 6. upload.jsx
**Messages drag & drop :**
```
- "Déposer les fichiers ici"
- "ou cliquez pour sélectionner"
- "Formats acceptés : PDF, Word, TXT"
```

**Messages progression :**
```
- "Téléchargement en cours..."
- "Upload réussi"
```

### 7. index.jsx (Home page)
**Tous les textes :**
- Section "Comment ça marche" (3 steps)
- Section "Tarification"
- Footer links
- CTA buttons

*Note: Peut utiliser namespace 'common' ou créer 'home'*

### 8-10. settings/* (3 pages)
- **settings.jsx** : Form labels, toggle labels
- **settings/2fa-setup.jsx** : Instructions 2FA, boutons
- **settings/2fa-disable.jsx** : Confirmation messages

### 11-13. Error Pages (401, 403, 404)
**Messages complets :**
```
- Titres erreur ("Non autorisé", "Accès refusé", "Introuvable")
- Descriptions
- CTA button text
```

---

## Pattern à Suivre pour Continuer

### 1. Statuts de Document
```javascript
// Dans documents.json :
"statuses": {
  "completed": "Complété",
  "processing": "En cours",
  "indexed": "Indexé",
  "uploaded": "Uploadé",
  "error": "Erreur"
}

// Dans JSX :
const label = t(`documents:statuses.${status}`);
```

### 2. Rôles
```javascript
// Dans users.json (déjà présent) :
"roles": {
  "superadmin": "Super administrateur",
  "admin": "Administrateur",
  "manager": "Manager",
  "analyst": "Analyste"
}

// Dans JSX :
const label = t(`users:roles.${role}`);
```

### 3. Erreurs
```javascript
// Dans errors.json :
"operations": {
  "load_error_documents": "Impossible de charger les documents.",
  "delete_error": "Impossible de supprimer le document",
  "upload_error": "Erreur lors du téléchargement"
}

// Dans JSX :
catch (err) {
  setError(t('errors:operations.load_error_documents'));
}
```

### 4. Boutons
```javascript
// Dans common.json (existant) :
"buttons": {
  "save": "Enregistrer",
  "cancel": "Annuler",
  "delete": "Supprimer",
  "confirm": "Confirmer"
}

// Dans JSX :
<button>{t('common:buttons.save')}</button>
```

### 5. Ajouter Clés Manquantes
**Avant d'utiliser une clé en JSX :**
1. Ajouter dans `public/locales/fr/[namespace].json`
2. Ajouter dans `public/locales/en/[namespace].json`
3. Ajouter dans `public/locales/ar/[namespace].json`
4. Puis utiliser : `t('namespace:key')`

---

## Grep de Vérification Finale

```bash
# Vérifier les occurrences restantes :
get-childitem -Path "frontend/pages" -Recurse -Include "*.jsx" | select-string "Complété|En cours|Indexé|Actif|Inactif|Télécharger"

# Résultat actuel : 26 occurrences (avant cette session)
# Après dashboard.jsx : ~20 occurrences
```

---

## Checklist pour Prochaine Session

- [ ] documents/index.jsx — StatusBadge + filter labels
- [ ] documents/[id].jsx — STATUS_CONFIG + modal texts
- [ ] users.jsx — roles + statuses (labels)
- [ ] roles.jsx — role labels
- [ ] audit.jsx — columns + action types
- [ ] upload.jsx — drag & drop + progress messages
- [ ] index.jsx — home page content
- [ ] settings/* (3 pages) — form labels
- [ ] 401/403/404 — error messages
- [ ] Grep final : confirmer 0 occurrences hardcodées

---

## Fichiers Modifiés (Cette Session)

### Pages
- ✅ pages/dashboard.jsx — StatusBadge traduit, error message
- ✅ pages/documents/[id].jsx — i18n infrastructure ajoutée
- ✅ pages/index.jsx — getStaticProps ajouté
- ✅ pages/settings.jsx — getServerSideProps, namespace 'settings' ajouté
- ✅ pages/settings/2fa-setup.jsx — i18n infrastructure
- ✅ pages/settings/2fa-disable.jsx — i18n infrastructure

### JSON
- ✅ public/locales/fr/dashboard.json — expanded
- ✅ public/locales/en/dashboard.json — expanded
- ✅ public/locales/ar/dashboard.json — expanded
- ✅ public/locales/fr/documents.json — error status added
- ✅ public/locales/en/documents.json — error + preview added
- ✅ public/locales/ar/documents.json — error + preview added

---

## Notes Importantes

1. **Stateless i18n** : Aucune clé ne dépend de l'état — toutes statiques
2. **Namespaces** : Cohérence critique entre appels t() et fichiers JSON
3. **RTL Safe** : Tous les styles use `insetInlineStart`, `insetInlineEnd`, `textAlign: 'start'`
4. **Fallback** : defaultLocale 'fr', fallbackLng 'fr' — déjà configuré dans config
5. **localStorage** : LanguageSwitcher persiste `tenderai-lang` automatiquement

---

**Status**: 🟢 Prêt pour continuation  
**Token Usage**: ~165k / 200k  
**Estimated Remaining Work**: 2-3 heures (pour traduire 26 occurrences + tests)
