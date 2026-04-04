# ==============================================================================
# MODEL: USER - 👤 Utilisateurs du système multi-tenant
# ==============================================================================
#
# 🎯 RÔLE :
# Gère l'authentification et l'identité des utilisateurs
# Chaque user appartient à UN tenant (isolation multi-tenant stricte)
#
# 🔐 SÉCURITÉ CRITIQUE :
# - Mot de passe TOUJOURS hashé (argon2/bcrypt) - JAMAIS en clair
# - Soft-delete pour conserver l'historique (audit trail)
# - Tracking des connexions pour détecter activités suspectes

from uuid import uuid4
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from .base import TenantModel  # ⚠️ TenantModel (car User a un tenant_id)


class User(TenantModel):  # 🏗️ Hérite de TenantModel → tenant_id, created_at, updated_at automatiques
    """
    Modèle User - Authentification et Identité
    
    🔐 SÉCURITÉ CRITIQUE :
    - password JAMAIS retourné dans les API responses
    - hashed_password: argon2/bcrypt (JAMAIS plaintext en DB)
    - is_deleted: soft-delete (conservation pour audit)
    - is_active: désactivation temporaire sans suppression
    - last_login_at: détection de comptes dormants/activité suspecte
    
    🏢 MULTI-TENANT :
    → Chaque user appartient à UN SEUL tenant
    → Un user du Tenant A ne voit PAS les données du Tenant B
    → RLS PostgreSQL filtre automatiquement par tenant_id
    
    📋 Champs principaux:
    - id: UUID (empêche énumération des users)
    - tenant_id: Tenant propriétaire (clé étrangère)
    - role_id: Rôle RBAC (permissions)
    - email: Login identifier (unique par tenant)
    - hashed_password: Mot de passe chiffré
    - full_name: Nom complet
    - is_active: Actif/désactivé
    - is_deleted: Supprimé logiquement (soft-delete)
    - last_login_at: Date dernière connexion
    - user_metadata: Configuration flexible JSON
    """
    
    __tablename__ = "users"  # 📊 Table PostgreSQL
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),                 # Type UUID
        primary_key=True,                   # 🔑 Clé primaire
        default=uuid4,                      # 🎲 UUID aléatoire auto-généré
        comment="Identifiant unique (empêche énumération)"
    )
    # 🔐 SÉCURITÉ : Pourquoi UUID et pas 1, 2, 3... ?
    # → Empêche l'énumération : impossible de tester /users/1, /users/2...
    # → Impossible de deviner le nombre total d'users
    # → Impossible de prédire l'ID du prochain user
    
    # ⚠️ tenant_id est déjà défini dans TenantModel (pas besoin de le redéfinir)
    
    role_id = Column(
        UUID(as_uuid=True),
        ForeignKey("roles.id", ondelete="SET NULL"),    # 🔗 Lien vers roles
                                                         # SET NULL = si role supprimé → role_id = NULL
        nullable=True,                                   # ✅ Optionnel
        index=True,                                      # 🚀 Index pour performance
        comment="Rôle RBAC (NULL = pas de rôle spécifique)"
    )
    # 🎭 RBAC (Role-Based Access Control) :
    # → Définit les permissions du user
    # → Exemples : "admin", "editor", "viewer"
    # → NULL = utilisateur sans rôle (permissions par défaut)
    
    # ==========================================================================
    # 🔐 AUTHENTICATION - Données de connexion
    # ==========================================================================
    
    email = Column(
        String(255),
        nullable=False,                     # OBLIGATOIRE
        index=True,                         # 🚀 Index pour recherches rapides
        comment="Email (login identifier, unique par tenant)"
    )
    # 📧 EMAIL UNIQUE PAR TENANT :
    # → alice@example.com peut exister dans Tenant A ET Tenant B
    # → Mais PAS deux fois dans le MÊME tenant
    # → Contrainte unique composite : (tenant_id, email)
    # → Définie via __table_args__ ci-dessous
    
    hashed_password = Column(
        String(255),
        nullable=False,                     # OBLIGATOIRE
        comment="Mot de passe hashé (argon2/bcrypt) - JAMAIS plaintext"
    )
    # 🔒 SÉCURITÉ CRITIQUE :
    # → JAMAIS stocker le mot de passe en clair
    # → Utiliser argon2 (recommandé) ou bcrypt pour hasher
    # → Hash = fonction unidirectionnelle (impossible de retrouver le password)
    #
    # 📖 Exemple de hash argon2 :
    # "$argon2id$v=19$m=65536,t=3,p=4$..."
    #
    # 💻 Code typique :
    # from argon2 import PasswordHasher
    # ph = PasswordHasher()
    # hashed = ph.hash("user_password")       # Hasher
    # ph.verify(hashed, "user_password")      # Vérifier → True
    
    # ==========================================================================
    # 👤 PROFILE - Informations utilisateur
    # ==========================================================================
    
    full_name = Column(
        String(255),
        nullable=True,                      # ✅ Optionnel
        comment="Nom complet de l'utilisateur"
    )
    # 📝 Exemples : "Alice Dupont", "Bob Martin"
    # 💡 Affiché dans l'UI au lieu de l'email
    
    # ==========================================================================
    # 🚦 STATUS - État du compte
    # ==========================================================================
    
    is_active = Column(
        Boolean,
        nullable=False,                     # OBLIGATOIRE
        default=True,                       # 🟢 Actif par défaut
        index=True,                         # 🚀 Index (requêtes fréquentes)
        comment="Compte actif ou désactivé (soft-disable)"
    )
    # 🔴 SOFT DISABLE :
    # → is_active = False → user ne peut plus se connecter
    # → Mais ses données restent (documents, logs, etc.)
    # → Peut être réactivé facilement
    #
    # 💡 Cas d'usage :
    # - Employé en congé
    # - Compte suspendu temporairement
    # - Attente de paiement
    
    is_deleted = Column(
        Boolean,
        nullable=False,                     # OBLIGATOIRE
        default=False,                      # 🟢 Non supprimé par défaut
        index=True,                         # 🚀 Index (filtrage fréquent)
        comment="Soft-delete pour audit trail (JAMAIS de hard delete)"
    )
    # 🗑️ SOFT DELETE PATTERN :
    # → UPDATE users SET is_deleted = true (au lieu de DELETE)
    #
    # ✅ AVANTAGES :
    # - Conservation de l'historique complet (audit, RGPD)
    # - Restauration facile du compte
    # - Foreign keys restent valides
    # - Conformité légale (conservation de données)
    #
    # 🔍 Usage :
    # db.query(User).filter(User.is_deleted == False, User.is_active == True)
    
    # ==========================================================================
    # 🔐 SECURITY AUDIT - Traçabilité
    # ==========================================================================
    
    last_login_at = Column(
        DateTime(timezone=True),            # DateTime avec timezone
        nullable=True,                      # ✅ Optionnel (NULL si jamais connecté)
        comment="Dernière connexion (NULL si jamais connecté)"
    )
    # ⏰ AUDIT DE SÉCURITÉ :
    # → Mis à jour à chaque login réussi
    # → Détecte :
    #   - Comptes dormants (pas de login depuis 6+ mois)
    #   - Activité suspecte (login depuis localisation inhabituelle)
    #   - Comptes compromis
    #
    # 💻 Code (dans endpoint de login) :
    # from datetime import datetime, timezone
    # user.last_login_at = datetime.now(timezone.utc)
    # db.commit()
    
    # ==========================================================================
    # ⚙️ CONFIGURATION FLEXIBLE - Paramètres personnalisés
    # ==========================================================================
    
    user_metadata = Column(
        "metadata",
        JSONB,                              # JSON binaire PostgreSQL
        nullable=False,                     # Ne peut pas être NULL
        default={},                         # {} par défaut
        server_default="'{}'::jsonb",       # Valeur par défaut au niveau DB
        comment="Configuration flexible : préférences, paramètres, etc."
    )
    # 📦 Exemples de contenu :
    # {
    #     "preferences": {
    #         "language": "fr",
    #         "timezone": "Europe/Paris",
    #         "theme": "dark",
    #         "notifications_enabled": true
    #     },
    #     "profile": {
    #         "avatar_url": "https://cdn.example.com/avatar.jpg",
    #         "phone": "+33612345678",
    #         "department": "Engineering"
    #     },
    #     "security": {
    #         "two_factor_enabled": false,
    #         "password_changed_at": "2026-01-01T00:00:00Z"
    #     }
    # }
    
    # ==========================================================================
    # 🔗 RELATIONSHIPS - Relations avec autres tables
    # ==========================================================================
    
    tenant = relationship(
        "Tenant",                           # 🏢 Tenant propriétaire
        back_populates="users",             # Bidirectionnel
        foreign_keys="[User.tenant_id]"     # ✅ Référence correcte à User.tenant_id
    )
    # 📖 Usage : user.tenant → Objet Tenant
    # Exemple : print(user.tenant.name)  # "Acme Corporation"
    
    role = relationship(
        "Role",                             # 🎭 Rôle RBAC
        back_populates="users",
        foreign_keys=[role_id]
    )
    # 📖 Usage : user.role → Objet Role
    # Exemple : if user.role.name == "admin": ...
    
    auth_sessions = relationship(
        "AuthSession",                      # 🔑 Sessions actives
        back_populates="user",
        cascade="all, delete-orphan",       # Si user supprimé → sessions supprimées
        foreign_keys="AuthSession.user_id"
    )
    # 📖 Usage : user.auth_sessions → Liste des sessions
    # 💡 Permet de déconnecter un user de tous ses appareils
    
    login_attempts = relationship(
        "LoginAttempt",                     # 📝 Tentatives de connexion
        back_populates="user",
        foreign_keys="LoginAttempt.user_id"
    )
    # 📖 Usage : user.login_attempts → Historique des tentatives (succès + échecs)
    # 💡 Audit trail pour détecter les attaques brute-force
    
    audit_logs = relationship(
        "AuditLog",                         # 📝 Logs d'audit
        back_populates="user",
        cascade="all, delete-orphan",
        foreign_keys="AuditLog.user_id"
    )
    # 📖 Usage : user.audit_logs → Toutes ses actions
    # 💡 Traçabilité complète (conformité RGPD)
    
    uploaded_documents = relationship(
        "Document",                         # 📄 Documents uploadés
        back_populates="uploaded_by_user",
        foreign_keys="Document.uploaded_by"
    )
    # 📖 Usage : user.uploaded_documents → Ses documents
    # ⚠️ PAS de cascade delete ! Documents appartiennent au tenant
    
    # ==========================================================================
    # 🔧 TABLE CONSTRAINTS - Contraintes au niveau table
    # ==========================================================================
    
    __table_args__ = (
        # 🔒 CONTRAINTE UNIQUE COMPOSITE : (tenant_id, email)
        # → Un email peut exister dans plusieurs tenants
        # → Mais PAS deux fois dans le même tenant
        Index(
            'idx_users_tenant_email_unique',
            'tenant_id', 'email',
            unique=True
        ),
        # 💡 Pourquoi pas unique=True sur la colonne email directement ?
        # → Parce qu'on veut : alice@example.com dans Tenant A ET Tenant B
        # → Mais PAS deux alice@example.com dans Tenant A
    )


# ==============================================================================
# 📚 RÉSUMÉ RAPIDE
# ==============================================================================
#
# 👤 USER = Un utilisateur du système
#
# 🎯 RÔLE :
# - Représente une personne pouvant se connecter
# - Appartient à UN tenant (isolation stricte)
# - A un rôle définissant ses permissions
#
# 🔐 SÉCURITÉ :
# - Mot de passe TOUJOURS hashé (argon2)
# - UUID comme ID (empêche énumération)
# - Soft-delete (historique pour audit)
# - Tracking des connexions
#
# 🔑 CHAMPS PRINCIPAUX :
# - id : UUID unique
# - tenant_id : Tenant propriétaire (de TenantModel)
# - role_id : Rôle RBAC
# - email : Login (unique par tenant)
# - hashed_password : Password hashé
# - full_name : Nom affiché
# - is_active : Actif/désactivé
# - is_deleted : Soft-delete
# - last_login_at : Dernière connexion
# - user_metadata : Config personnalisée
#
# 🔗 RELATIONS :
# - tenant → Son organisation
# - role → Ses permissions
# - auth_sessions → Sessions actives
# - audit_logs → Historique d'actions
# - uploaded_documents → Ses documents
#
# 💡 EXEMPLE :
# user = User(
#     email="alice@acme.com",
#     hashed_password="$argon2id$v=19$...",
#     full_name="Alice Dupont",
#     tenant_id=tenant.id,
#     role_id=admin_role.id,
#     is_active=True,
#     user_metadata={"preferences": {"language": "fr"}}
# )
#
# ==============================================================================