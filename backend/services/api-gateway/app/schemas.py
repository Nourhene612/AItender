# ==============================================================================
# SCHEMAS.PY — Validation des données entrantes et sortantes
# ==============================================================================
#
# 🎯 CE FICHIER RÉPOND À : "Quelles données sont acceptées, et sous quelle forme ?"
#
# 📖 C'EST QUOI UN SCHEMA PYDANTIC ?
# ------------------------------------
# Un "schema" est un modèle qui décrit la FORME attendue des données.
# Pydantic les utilise pour valider automatiquement les données avant
# qu'elles n'entrent dans l'application.
#
# Exemple :
#   class UserLogin(BaseModel):
#       email: EmailStr   ← doit être un email valide
#       password: str     ← doit être une chaîne
#
# Si le client envoie {"email": "pasUnemail", "password": 123}
# → Pydantic rejette automatiquement avec un message d'erreur 422.
# → Le code de l'application n'est JAMAIS atteint avec des données invalides.
#
# ==============================================================================
#
# 📖 POURQUOI 3 TYPES DE SCHEMAS PAR ENTITÉ ?
# ---------------------------------------------
# Pour chaque entité (User, Document, etc.) on a en général 3 schemas :
#
#   XxxCreate   → Ce que le CLIENT envoie pour CRÉER un objet
#                 Exemple : UserCreate contient email + password + full_name
#
#   XxxUpdate   → Ce que le CLIENT envoie pour MODIFIER un objet (PATCH)
#                 Tous les champs sont optionnels (on ne met à jour que ce qu'on envoie)
#
#   XxxResponse → Ce que le SERVEUR renvoie au client
#                 ⚠️ Ne contient JAMAIS le mot de passe ou les secrets !
#
# ==============================================================================
#
# 📖 LE SCHEMA LE PLUS IMPORTANT : UserProfileResponse
# -------------------------------------------------------
# C'est celui que le frontend (AuthContext.jsx) attend sur GET /auth/me.
# Il fusionne les infos user + tenant dans une seule réponse.
# CORRECTION : l'ancien UserDetailResponse n'avait pas tenant_name
# ni subscription_plan → le frontend plantait silencieusement.
#
# ==============================================================================

from pydantic import BaseModel, Field, EmailStr
from datetime import datetime
from typing import Optional, List, Dict, Any
from uuid import UUID


# ==============================================================================
# 🏢 TENANT (Organisation / Client)
# ==============================================================================
# Un "tenant" = une organisation cliente de TenderAI.
# Ex: BuildCorp est un tenant, AquaTech est un autre tenant.
# Chaque tenant voit UNIQUEMENT ses propres données (isolation RLS).

class TenantCreate(BaseModel):
    """
    Données pour créer une organisation.
    Utilisé par : POST /api/v1/tenants (admin système uniquement)
    """
    name: str = Field(..., min_length=1, max_length=255,
                      description="Nom de l'organisation")
    email: EmailStr = Field(..., description="Email principal de contact")
    subscription_plan: str = Field(
        default="free",
        pattern="^(free|starter|professional|enterprise)$",
        description="Plan tarifaire. Doit être exactement l'un de ces 4 mots."
    )


class TenantUpdate(BaseModel):
    """
    Données pour modifier une organisation.
    Tous les champs sont optionnels → on envoie seulement ce qu'on veut changer.
    """
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    subscription_plan: Optional[str] = Field(
        None, pattern="^(free|starter|professional|enterprise)$"
    )
    is_active: Optional[bool] = None
    tenant_metadata: Optional[Dict[str, Any]] = None


class TenantResponse(BaseModel):
    """
    Données d'une organisation envoyées au client.

    ✅ Inclut : id, name, email, subscription_plan, is_active
    ❌ N'inclut PAS : informations financières sensibles, clés API, etc.

    Config.from_attributes = True permet de convertir directement un objet
    SQLAlchemy (résultat de db.query()) en réponse JSON sans étape manuelle.
    """
    id: UUID
    name: str
    email: str
    subscription_plan: str
    is_active: bool
    tenant_metadata: Dict[str, Any]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True  # Convertit automatiquement un objet ORM en JSON


# ==============================================================================
# 👤 ROLE (Contrôle d'accès RBAC)
# ==============================================================================
# Un rôle définit ce qu'un utilisateur peut faire.
# RBAC = Role-Based Access Control (contrôle d'accès basé sur les rôles).
# Exemple : role "analyst" peut lire les documents mais pas les supprimer.

class RoleCreate(BaseModel):
    """Données pour créer un rôle."""
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = None
    permissions: Dict[str, Any] = Field(
        default_factory=dict,
        description="Permissions au format JSON. Ex: {'documents': 'read', 'users': 'none'}"
    )


class RoleUpdate(BaseModel):
    """Données pour modifier un rôle (tous les champs optionnels)."""
    name: Optional[str] = None
    description: Optional[str] = None
    permissions: Optional[Dict[str, Any]] = None


class RoleResponse(BaseModel):
    """Données d'un rôle envoyées au client."""
    id: UUID
    tenant_id: UUID
    name: str
    description: Optional[str]
    permissions: Dict[str, Any]
    is_system: bool  # True = rôle créé par le système (immuable). False = créé par l'admin.
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ==============================================================================
# 👤 USER (Utilisateur)
# ==============================================================================

class UserCreate(BaseModel):
    """
    Données pour créer un utilisateur.

    ⚠️ SÉCURITÉ : le champ `password` est le mot de passe EN CLAIR.
    Il sera immédiatement hashé par get_password_hash() avant d'être
    stocké en base. Le mot de passe en clair ne touche JAMAIS la DB.
    
    Accepte SOIT role_id (UUID), SOIT role (nom de rôle string).
    Si role (string) est fourni, l'API cherchera le rôle par son nom.
    """
    email: EmailStr
    full_name: str = Field(..., min_length=1, max_length=255)
    password: str = Field(..., min_length=8,
                          description="Minimum 8 caractères. Sera hashé (Argon2id) avant stockage.")
    role_id: Optional[UUID] = None  # Si fourni, UUID du rôle
    role: Optional[str] = None  # Si fourni (ex: 'analyst', 'admin'), sera résolu par le backend


class UserLogin(BaseModel):
    """
    Credentials pour se connecter.
    Envoyé par le frontend sur POST /api/v1/auth/login.
    """
    email: EmailStr
    password: str  # En clair ici, comparé au hash en DB via verify_password()


class UserUpdate(BaseModel):
    """
    Données pour modifier un utilisateur.
    Tous optionnels → on ne met à jour que ce qui est envoyé.
    """
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    password: Optional[str] = Field(None, min_length=8,
                                    description="Si fourni, sera hashé avant stockage")
    is_active: Optional[bool] = None
    role_id: Optional[UUID] = None


class UserResponse(BaseModel):
    """
    Données utilisateur de base envoyées au client.

    ✅ Inclut : id, email, full_name, tenant_id, role_id, is_active
    ❌ N'inclut JAMAIS : hashed_password, tokens, clés secrètes

    Règle d'or : un schema Response ne doit JAMAIS exposer de données
    qui permettraient de compromettre la sécurité.
    """
    id: UUID
    tenant_id: UUID
    role_id: Optional[UUID]
    email: str
    full_name: Optional[str]
    is_active: bool
    last_login_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class UserDetailResponse(UserResponse):
    """
    Données utilisateur avec son rôle inclus (jointure).
    Hérite de UserResponse + ajoute l'objet rôle complet.
    """
    role: Optional[RoleResponse] = None


class UserProfileResponse(BaseModel):
    """
    ✅ NOUVEAU SCHEMA — Profil enrichi pour le frontend (AuthContext.jsx).

    📖 POURQUOI CE NOUVEAU SCHEMA ?
    ---------------------------------
    L'ancien GET /auth/me retournait UserDetailResponse qui ne contenait
    PAS les infos du tenant (tenant_name, subscription_plan, tenant_color).

    Or le frontend (AuthContext.jsx) a besoin de :
        profile.tenant_id           → pour afficher le badge RLS
        profile.tenant_name         → pour afficher "BuildCorp" dans la sidebar
        profile.subscription_plan   → pour afficher le plan tarifaire
        profile.tenant_color        → pour la couleur accent de l'UI

    Ce schema fusionne les données user + tenant dans une seule réponse,
    ce que le frontend peut consommer directement.

    FLUX :
        GET /api/v1/auth/me
        → get_current_user() extrait user_id du JWT
        → On charge l'objet User depuis la DB
        → On charge l'objet Tenant depuis la DB
        → On construit ce UserProfileResponse
        → Frontend reçoit tout en une seule requête
    """
    # ── Champs de l'utilisateur ────────────────────────────────────────────────
    id: UUID
    email: str
    full_name: Optional[str]
    role: Optional[str] = None     # Nom lisible du rôle (ex: "analyst", "admin")
    is_active: bool
    last_login_at: Optional[datetime]
    created_at: datetime

    # ── Champs du tenant (attendus par AuthContext.jsx) ────────────────────────
    tenant_id: UUID
    tenant_name: str               # ← "BuildCorp International" affiché dans la sidebar
    subscription_plan: str         # ← "professional" affiché dans le badge RLS
    tenant_color: Optional[str] = None  # ← "#D4A84B" (or) ou "#4B9FD4" (bleu)

    # ── Statut 2FA (pour afficher/masquer les boutons 2FA dans settings) ────────
    totp_enabled: bool = False     # ← True si l'utilisateur a 2FA activée

    class Config:
        from_attributes = True


# ==============================================================================
# 🔐 AUTH (Tokens & Sessions)
# ==============================================================================

class TokenResponse(BaseModel):
    """
    Réponse après un login réussi ou un refresh réussi.

    Le client doit :
    1. Sauvegarder access_token  → l'envoyer dans Authorization: Bearer <token>
    2. Sauvegarder refresh_token → l'envoyer sur /auth/refresh quand access_token expire
    3. expires_in : le client peut calculer quand refresh le token (en secondes)
    """
    access_token: str    # JWT court terme (30 min) pour toutes les requêtes
    refresh_token: str   # JWT long terme (7 jours) pour renouveler access_token
    token_type: str = "bearer"  # Standard OAuth2 : toujours "bearer"
    expires_in: int = 1800      # 30 min en secondes


class RefreshRequest(BaseModel):
    """
    Body pour POST /api/v1/auth/refresh.
    Le client envoie son refresh_token pour obtenir un nouvel access_token.
    """
    refresh_token: str


class AuthSessionCreate(BaseModel):
    """Métadonnées optionnelles lors du login (pour l'audit de sécurité)."""
    user_agent: Optional[str] = None   # Ex: "Mozilla/5.0 (Windows NT...)"
    ip_address: Optional[str] = None   # Ex: "192.168.1.100"


class AuthSessionResponse(BaseModel):
    """
    Représentation d'une session active (un appareil connecté).

    Utile pour afficher "Sessions actives" dans les paramètres de compte :
    - "Chrome sur Windows — connecté depuis 192.168.1.100"
    - revoked_at = None → session active
    - revoked_at non nul → session terminée (logout)
    """
    id: UUID
    user_id: UUID
    tenant_id: UUID
    jti: UUID           # Identifiant du JWT associé à cette session
    user_agent: Optional[str]
    ip_address: Optional[str]
    created_at: datetime
    expires_at: datetime
    revoked_at: Optional[datetime]  # None si session active, date si révoquée
    last_used_at: Optional[datetime]

    class Config:
        from_attributes = True


class LoginAttemptResponse(BaseModel):
    """
    Tentative de login (succès ou échec) — journal d'audit immuable.

    Utile pour détecter les attaques brute-force :
    5 échecs consécutifs → bloquer le compte temporairement.
    """
    id: int
    user_id: Optional[UUID]
    email: str
    ip_address: Optional[str]
    success: bool                  # True = login réussi, False = échec
    failure_reason: Optional[str]  # "bad_password", "user_not_found", "account_inactive"
    created_at: datetime

    class Config:
        from_attributes = True


# ==============================================================================
# 📄 DOCUMENT (Appel d'offres)
# ==============================================================================

class DocumentCreate(BaseModel):
    """
    Données pour uploader un document.
    Le tenant_id N'EST PAS ici → il est pris depuis le JWT dans la route.
    """
    filename: str = Field(..., min_length=1, max_length=255)
    storage_path: str      # Chemin sur le serveur ou S3
    file_size: Optional[int] = None
    mime_type: Optional[str] = None
    language: Optional[str] = None
    document_metadata: Optional[Dict[str, Any]] = None
    # document_metadata peut contenir :
    # { "compliance_score": 87, "budget_eur": 5000000, "deadline": "2026-06-01",
    #   "ref": "AO-2026-001", "category": "Infrastructure" }


class DocumentResponse(BaseModel):
    """Données d'un document envoyées au client."""
    id: UUID
    tenant_id: UUID      # Inclus pour le frontend (affichage du badge RLS)
    filename: str
    storage_path: str
    file_size: Optional[int]
    mime_type: Optional[str]
    language: Optional[str]
    status: str          # "uploaded", "processing", "completed", etc.
    document_metadata: Dict[str, Any]
    uploaded_by: Optional[UUID]
    created_by: Optional[UUID]
    is_deleted: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentDetailResponse(DocumentResponse):
    """Document avec l'objet User de l'uploadeur inclus (jointure)."""
    uploaded_by_user: Optional[UserResponse] = None
#################################################################################

class DocumentDeleteRequest(BaseModel):
    """Requête de suppression avec raison optionnelle."""
    reason: Optional[str] = None
    
class DocumentDeleteResponse(BaseModel):
    """Réponse de suppression."""
    id: UUID
    filename: str
    deleted_at: datetime
    deleted_by: UUID
    reason: Optional[str]
    message: str
###############################################################################


# ==============================================================================
# 📊 STATS DASHBOARD
# ==============================================================================

class DocumentStatsResponse(BaseModel):
    """
    Statistiques agrégées pour le tableau de bord.
    Retournées par GET /api/v1/me/documents/stats.

    Le tenant_id est extrait du JWT → les stats sont automatiquement
    celles du bon tenant (isolation garantie par RLS).
    """
    total: int                              # Nombre total de documents
    completed: int                          # Documents avec status="completed"
    processing: int                         # Documents en cours de traitement
    avg_score: Optional[float]              # Score moyen de conformité (0-100)
    total_budget_eur: Optional[float]       # Somme des budgets en euros
    next_deadline: Optional[Dict[str, Any]] # Prochain appel d'offres à échéance
    # next_deadline = {"ref": "AO-2026-001", "deadline": "2026-06-01", "days_remaining": 15}


# ==============================================================================
# 📝 AUDIT LOG (Journal immuable)
# ==============================================================================

class AuditLogResponse(BaseModel):
    """
    Entrée du journal d'audit — READ ONLY.

    📖 PROPRIÉTÉ CLÉ : ce journal est IMMUABLE.
    Les logs ne peuvent être qu'ajoutés (INSERT), jamais modifiés (UPDATE/DELETE).
    Un hash chain (chaque entrée contient le hash de la précédente) permet
    de détecter toute tentative de falsification rétroactive.

    Utile pour répondre à : "Qui a supprimé ce document le 14 février ?"
    """
    id: int
    tenant_id: UUID
    user_id: Optional[UUID] = None
    action: str          # "create", "read", "update", "delete", "login", "logout"
    resource_type: str   # "document", "user", "role", "tenant"
    resource_id: Optional[UUID] = None
    old_value: Optional[Dict[str, Any]] = None  # État avant modification
    new_value: Optional[Dict[str, Any]] = None  # État après modification
    status: str = "success"          # "success" ou "failure"
    reason: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    timestamp: datetime
    hash: Optional[str] = None         # SHA256 de ce log + hash précédent
    previous_hash: Optional[str] = None  # Hash du log précédent (chaîne d'intégrité)

    class Config:
        from_attributes = True


# ==============================================================================
# 🖥️  DASHBOARD (Vue agrégée)
# ==============================================================================

class DashboardResponse(BaseModel):
    """
    Réponse complète pour le tableau de bord.
    Retournée par GET /api/v1/me/dashboard.

    Contient tout ce dont le frontend a besoin en une seule requête :
    - Infos du tenant (pour la sidebar)
    - Profil de l'utilisateur
    - Liste des documents récents (10 derniers)
    - Activité récente (5 derniers logs d'audit)
    - Compteur total de documents

    ✅ ISOLATION : les données sont celles du tenant de l'utilisateur
    connecté uniquement (filtrées par RLS).
    """
    tenant: TenantResponse
    user: UserResponse
    documents: List[DocumentResponse]
    total_documents: int
    recent_audits: List[AuditLogResponse]

    class Config:
        from_attributes = True


# ==============================================================================
# 🛠️  UTILITAIRES
# ==============================================================================

class ErrorResponse(BaseModel):
    """
    Format standardisé pour toutes les erreurs API.

    Exemples :
        400 → {"detail": "Email déjà utilisé",       "error_code": "duplicate_email"}
        401 → {"detail": "Token invalide ou expiré", "error_code": "invalid_token"}
        403 → {"detail": "Rôle admin requis",        "error_code": "forbidden"}
        404 → {"detail": "Document non trouvé",      "error_code": "not_found"}
    """
    detail: str
    error_code: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class PaginatedResponse(BaseModel):
    """
    Réponse paginée standardisée pour les listes.

    Toutes les routes qui retournent une liste utilisent ce format.
    Le frontend peut ainsi générer la pagination de façon cohérente.

    Exemple de réponse JSON :
        {
            "items": [{...}, {...}, ...],   ← éléments de la page courante
            "total": 237,                   ← nombre total d'éléments
            "page": 2,                      ← page courante
            "page_size": 10,                ← éléments par page
            "pages": 24                     ← nombre total de pages
        }

    Utilisation frontend :
        - Désactiver "Précédent" si page == 1
        - Désactiver "Suivant" si page >= pages
        - Afficher "Résultats 11-20 sur 237"
    """
    items: List[Any]
    total: int
    page: int
    page_size: int
    pages: int


