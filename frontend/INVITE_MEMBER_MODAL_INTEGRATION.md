// =============================================================================
// FRONTEND INTEGRATION GUIDE — InviteMemberModal Component
// =============================================================================
//
// 📍 FICHIERS CRÉÉS :
// ────────────────────────────────────────────────────────────────────────
// 1. types/team.ts                        — Types & constantes
// 2. lib/toast.ts                         — Système de notifications
// 3. components/team/InviteMemberModal.tsx — Modal d'invitation
// 4. app/dashboard/admin/equipe/page.tsx — Page équipe complète
//
// =============================================================================

// STEP 1 : IMPORTER LE MODAL DANS LA PAGE ÉQUIPE
// ═════════════════════════════════════════════════

import InviteMemberModal from '@/components/team/InviteMemberModal'
import { useAuth } from '@/context/AuthContext'
import { useState } from 'react'

export default function EquipePage() {
  const { user } = useAuth()
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Vérifier que l'utilisateur est admin
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin'

  if (!isAdmin) return <div>Accès refusé</div>

  return (
    <div>
      <button onClick={() => setIsModalOpen(true)}>
        Inviter un membre
      </button>

      <InviteMemberModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={(email) => {
          console.log(`Invitation envoyée à ${email}`)
          // Rafraîchir la liste des membres ici
        }}
      />
    </div>
  )
}

// STEP 2 : COMPORTEMENT DU MODAL
// ═════════════════════════════════════════════════

/*
1. OUVERTURE
   - Bouton "Inviter un membre" avec icône Plus
   - Modal s'anime avec Framer Motion (slide-up + fade)
   - Header avec titre, sous-titre, et bouton X pour fermer
   - Génère une clé d'idempotence (UUID) une seule fois par ouverture

2. FORMULAIRE
   - Email: validation email avec Zod
   - Rôle: select avec 4 options (manager, analyst, contributor, viewer)
   - Message: textarea optionnel, max 300 caractères
   - Description dynamique du rôle sous le select

3. ENVOI
   - POST /api/v1/admin/users/invite
   - Payload: { email, role, message? }
   - Header idempotency: X-Idempotency-Key: <uuid>
   - Bouton désactivé avec spinner pendant l'envoi

4. SUCCÈS
   - Toast vert: "Invitation envoyée à <email>"
   - Modal ferme automatiquement
   - Formulaire reset
   - Callback onSuccess() appelé

5. ERREUR 429 (Rate limit)
   - Affiche: "Trop de tentatives. Réessayez dans {X}s"
   - Lit X depuis header X-RateLimit-Reset
   - Bouton désactivé pendant le countdown
   - Modal reste ouvert pour permettre réessai

6. AUTRE ERREUR
   - Affiche message d'erreur en rouge sous le formulaire
   - Modal reste ouvert
   - Utilisateur peut corriger et réessayer
*/

// STEP 3 : STYLES ET CSS
// ═════════════════════════════════════════════════

/*
PALETTE COLOR:
- Navy:  var(--navy, #0F1C35)
- Amber: var(--amber, #C4962A)
- Cream: var(--color-background-primary, #F5F3EE)

TAILWIND CLASSES UTILISÉES:
- .font-heading (Sora)
- .font-sans (IBM Plex)
- Focus rings: ring-2 avec couleurs CSS custom

RESPONSIVE:
- Modal: max-w-[480px] centré
- Overlay: fixed inset-0
- Pas de emoji UI, aucun inline style (sauf colors dynamiques)
*/

// STEP 4 : INTÉGRATION DANS LE CONTEXTE D'AUTHENTIFICATION
// ═════════════════════════════════════════════════

/*
Le modal utilise:
- useAuth() pour accéder au user et vérifier le rôle
- Ne pas passer user?.tenant_id (tenant_id extrait du JWT au backend)

Exemple:
const { user } = useAuth()
if (user.role !== 'admin') return null
*/

// STEP 5 : API ENDPOINTS UTILISÉS
// ═════════════════════════════════════════════════

/*
ENDPOINT : POST /api/v1/admin/users/invite
STATUS: ✅ EXISTANT

PAYLOAD:
{
  email: "user@org.tn",
  role: "manager" | "analyst" | "contributor" | "viewer",
  message?: "Optional custom message"
}

HEADERS:
- X-Idempotency-Key: <UUID>  (utilisé pour éviter les doublons)
- Content-Type: application/json (défini par axios)

RÉPONSE (200):
{
  "status": "success",
  "message": "Invitation sent to user@org.tn",
  "token": "optional_token_for_debug"
}

ERREUR (400):
{
  "detail": "Email validation error..." 
  // ou "User already exists..."
}

ERREUR (429):
Headers:
  X-RateLimit-Reset: 60
Body:
  {"detail": "Too many requests..."}
*/

// STEP 6: TOAST NOTIFICATIONS
// ═════════════════════════════════════════════════

import { showToast } from '@/lib/toast'

// Success (3s duration)
showToast('Invitation envoyée à user@org.tn', 'success')

// Error
showToast('Une erreur est survenue', 'error')

// Info
showToast('Information utile', 'info')

// Warning
showToast('Attention requise', 'warning')

// STEP 7: VALIDATION ZÖD SCHEMA
// ═════════════════════════════════════════════════

/*
const inviteFormSchema = z.object({
  email: z.string().email('Email invalide').min(1, 'Champ requis'),
  role: z.enum(['manager', 'analyst', 'contributor', 'viewer']),
  message: z.string().max(300, 'Maximum 300 caractères').optional().nullable(),
})
*/

// STEP 8: FLUX DE SÉCURITÉ
// ═════════════════════════════════════════════════

/*
1. ✅ Vérification admin: user.role === 'admin'
2. ✅ Idempotency key UUIDv4 généré une seule fois
3. ✅ Validation Zod stricte côté frontend
4. ✅ Extraction errorMessage() pour affichage user-friendly
5. ✅ Jamais localStorage ni token manuel
6. ✅ Tenant_id extrait du JWT (pas envoyé par client)
7. ✅ Rate limiting respect (429 handling)
8. ✅ Textarea max 300 chars
9. ✅ Destroy modal state lors de fermeture
*/

export {}
