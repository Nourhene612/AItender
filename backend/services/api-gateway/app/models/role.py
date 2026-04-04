# ==============================================================================
# MODEL: ROLE - 🎭 Gestion des permissions et rôles (RBAC)
# ==============================================================================
#
# 🎯 RÔLE :
# Définit les permissions des utilisateurs via RBAC (Role-Based Access Control)
# Chaque tenant peut créer ses propres rôles personnalisés
#
# 🔐 SÉCURITÉ :
# - Rôles système (admin, user, viewer) : immuables, créés automatiquement
# - Rôles custom : créés par les admins de chaque tenant
# - Permissions stockées en JSONB pour flexibilité maximale

from uuid import uuid4
from sqlalchemy import Column, String, Text, Boolean, ForeignKey, UniqueConstraint, Index
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from .base import TenantModel  


class Role(TenantModel):  # 🏗️ Hérite de TenantModel → aura tenant_id, created_at, updated_at
    """
    Modèle Role - RBAC (Role-Based Access Control)
    
    🤔 C'est quoi RBAC ?
    → Role-Based Access Control = Contrôle d'accès basé sur les rôles
    → Au lieu de donner des permissions à chaque user individuellement,
      on crée des RÔLES avec des permissions, puis on assigne les rôles aux users
    
    📊 EXEMPLE CONCRET :
    Tenant "Acme Corp" a 3 rôles :
    1. Admin (is_system=true) → permissions: {"*": "*"} (tout peut tout faire)
    2. Editor (custom) → permissions: {"documents": ["read", "write"], "reports": ["read"]}
    3. Viewer (is_system=true) → permissions: {"documents": ["read"], "reports": ["read"]}
    
    User Alice = role "Admin" → peut tout faire
    User Bob = role "Editor" → peut lire/écrire docs, lire rapports
    User Charlie = role "Viewer" → peut seulement lire
    
    🏢 MULTI-TENANT :
    - Chaque tenant a ses propres rôles (isolation)
    - "Admin" du Tenant A ≠ "Admin" du Tenant B (deux rôles différents)
    - Tenant A peut créer un rôle "Financial Analyst" que Tenant B n'a pas
    
    🔒 RÔLES SYSTÈME vs CUSTOM :
    - is_system=true → Rôles de base (admin, user, viewer), immuables, créés automatiquement
    - is_system=false → Rôles custom créés par les admins du tenant, modifiables/supprimables
    
    📋 PATTERNS DE PERMISSIONS (exemples) :
    - {"documents": "all", "users": "all"} = Admin complet
    - {"documents": "read", "reports": "read"} = Viewer (lecture seule)
    - {"documents": "*", "users": "*"} = Wildcard (toutes les actions)
    - {"documents": ["read", "write"], "reports": ["read"]} = Permissions granulaires
    
    🔑 Champs principaux:
    - id: UUID unique du rôle
    - tenant_id: À quel tenant appartient ce rôle ?
    - name: Nom du rôle (ex: "admin", "editor", "financial_analyst")
    - description: Texte expliquant ce que peut faire ce rôle
    - permissions: JSONB avec la structure des permissions
    - is_system: true = immuable (système), false = modifiable (custom)
    """
    
    __tablename__ = "roles"  # 📊 Table PostgreSQL
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),                 # Type UUID
        primary_key=True,                   # 🔑 Clé primaire
        default=uuid4,                      # 🎲 Génération automatique
        comment="Role ID"
    )
    
    # tenant_id est fourni par TenantModel (TenantMixin) — NE PAS redéclarer ici
    # (évite duplication de colonne lorsque l'on hérite de TenantModel)
    
    # ==========================================================================
    # 📝 INFORMATIONS DU RÔLE
    # ==========================================================================
    
    name = Column(
        String(100),                        # Limité à 100 caractères
        nullable=False,                     # OBLIGATOIRE (un rôle doit avoir un nom)
        comment="Nom du rôle: admin, user, viewer, analyst, custom_name"
    )
    # 📖 CONVENTIONS DE NOMMAGE :
    # - Rôles système : "admin", "user", "viewer" (minuscules, anglais)
    # - Rôles custom : "financial_analyst", "hr_manager", "sales_rep"
    #
    # ⚠️ ATTENTION : Le nom doit être unique PAR tenant !
    # → Pas deux rôles "admin" dans le même tenant
    # → Mais Tenant A et Tenant B peuvent tous deux avoir un rôle "admin"
    # → Index composite à créer : CREATE UNIQUE INDEX ON roles(tenant_id, name);
    
    description = Column(
        Text,                               # Texte illimité (contrairement à String)
        nullable=True,                      # ✅ OPTIONNEL (mais recommandé pour la documentation)
        comment="Description du rôle pour UI/documentation"
    )
    # 💡 Exemples de descriptions :
    # - "Administrateur avec accès complet au système"
    # - "Analyste financier : lecture des rapports, export des données"
    # - "Visualisateur : consultation seulement, aucune modification"
    #
    # 🎨 UTILISÉ DANS L'UI :
    # → Affiché quand un admin assigne un rôle à un user
    # → Aide les admins à comprendre ce que fait chaque rôle
    
    # ==========================================================================
    # 🔐 PERMISSIONS - Le cœur du système RBAC
    # ==========================================================================
    
    permissions = Column(
        JSONB,                              # Type JSON PostgreSQL (binaire, indexable)
        nullable=False,                     # Ne peut pas être NULL
        default={},                         # Dictionnaire vide par défaut (pas de permissions)
        server_default="'{}'::jsonb",       # Valeur par défaut au niveau DB
        comment="Permissions JSONB flexible: {resource: [action1, action2]}"
    )
    # 🎯 STRUCTURE DES PERMISSIONS (plusieurs patterns possibles) :
    #
    # 📋 PATTERN 1 - LISTE D'ACTIONS :
    # {
    #     "documents": ["read", "write", "delete"],
    #     "users": ["read", "write"],
    #     "reports": ["read"],
    #     "settings": []  # Pas d'accès
    # }
    # → Permissions granulaires par ressource
    # → Vérification : if "write" in role.permissions.get("documents", [])
    #
    # 📋 PATTERN 2 - NIVEAU D'ACCÈS :
    # {
    #     "documents": "all",      # Toutes les actions
    #     "users": "read",         # Lecture seulement
    #     "reports": "write",      # Lecture + écriture
    #     "settings": "none"       # Aucun accès
    # }
    # → Plus simple, moins granulaire
    # → Vérification : if role.permissions.get("documents") in ["all", "write"]
    #
    # 📋 PATTERN 3 - WILDCARD :
    # {
    #     "*": "*"  # TOUTES les permissions sur TOUTES les ressources
    # }
    # → Super admin qui peut tout faire
    # → Vérification : if role.permissions.get("*") == "*"
    #
    # 📋 PATTERN 4 - HIÉRARCHIQUE :
    # {
    #     "documents": {
    #         "proposals": ["read", "write"],
    #         "contracts": ["read"],
    #         "invoices": []
    #     },
    #     "admin": {
    #         "users": ["read", "write", "delete"],
    #         "roles": ["read"]
    #     }
    # }
    # → Très granulaire, structure complexe
    # → Permet des permissions très précises
    #
    # 💡 EXEMPLES CONCRETS :
    #
    # 🔴 ADMIN (tout peut tout faire) :
    # {"*": "*"}
    # ou
    # {"documents": "all", "users": "all", "reports": "all", "settings": "all"}
    #
    # 🟡 EDITOR (lecture/écriture limitée) :
    # {"documents": ["read", "write"], "reports": ["read"], "users": ["read"]}
    #
    # 🟢 VIEWER (lecture seule) :
    # {"documents": ["read"], "reports": ["read"]}
    #
    # 🟣 ANALYST (rôle custom) :
    # {"documents": ["read"], "reports": ["read", "write", "export"], "analytics": ["read"]}
    #
    # 💻 VÉRIFICATION DANS LE CODE :
    # def can_user_perform_action(user, resource, action):
    #     if not user.role:
    #         return False
    #     
    #     perms = user.role.permissions
    #     
    #     # Super admin
    #     if perms.get("*") == "*":
    #         return True
    #     
    #     # Vérifier la ressource spécifique
    #     resource_perms = perms.get(resource, [])
    #     
    #     if resource_perms == "all" or resource_perms == "*":
    #         return True
    #     
    #     if isinstance(resource_perms, list):
    #         return action in resource_perms
    #     
    #     return False
    
    # ==========================================================================
    # 🔒 RÔLE SYSTÈME vs CUSTOM
    # ==========================================================================
    
    is_system = Column(
        Boolean,
        nullable=False,                     # OBLIGATOIRE
        default=False,                      # 🟢 Par défaut = rôle custom (modifiable)
        index=True,
        comment="true = rôle système (immuable), false = custom (modifiable)"
    )
    # 🔐 RÔLES SYSTÈME (is_system=true) :
    # → Créés automatiquement à la création du tenant
    # → Exemples : "admin", "user", "viewer"
    # → IMMUABLES : ne peuvent pas être modifiés ou supprimés
    # → Garantit qu'il y a toujours des rôles de base fonctionnels
    #
    # ✏️ RÔLES CUSTOM (is_system=false) :
    # → Créés par les admins du tenant selon leurs besoins
    # → Exemples : "financial_analyst", "hr_manager", "project_lead"
    # → MODIFIABLES : peuvent être édités ou supprimés
    # → Permettent une personnalisation complète
    #
    # 💻 VÉRIFICATION DANS LE CODE (empêcher modification de rôles système) :
    # @app.put("/roles/{role_id}")
    # def update_role(role_id: UUID, updates: RoleUpdate):
    #     role = db.query(Role).filter(Role.id == role_id).first()
    #     
    #     if role.is_system:
    #         raise HTTPException(403, "Cannot modify system roles")
    #     
    #     # Appliquer les updates...
    
    # ==========================================================================
    # 🔗 RELATIONSHIPS - Relations avec les autres tables
    # ==========================================================================
    
    tenant = relationship(
        "Tenant",                           # 🏢 Relation vers le Tenant
        back_populates="roles",             # Bidirectionnel : tenant.roles
        foreign_keys="[Role.tenant_id]"
    )
    # 📖 Usage : role.tenant → Récupère l'objet Tenant propriétaire
    # Exemple : print(role.tenant.name)  # "Acme Corporation"
    
    users = relationship(
        "User",                             # 👥 Relation vers les Users
        back_populates="role",              # Bidirectionnel : user.role
        foreign_keys="User.role_id"         # Colonne de liaison dans la table users
    )
    # 📖 Usage : role.users → Liste de tous les users ayant ce rôle
    # Exemple : 
    # admin_role = db.query(Role).filter(Role.name == "admin").first()
    # admins = admin_role.users  # Tous les admins du tenant
    # print(f"Il y a {len(admins)} administrateurs")
    #
    # ⚠️ ATTENTION : Pas de cascade delete ici !
    # → Si un rôle est supprimé, les users gardent leur role_id (qui devient NULL)
    # → Évite de "casser" les users en supprimant leur rôle
    # → Dans User, ondelete="SET NULL" est défini
    
    # ==========================================================================
    # 🔧 CONTRAINTES DE TABLE
    # ==========================================================================
    
    __table_args__ = (
        UniqueConstraint('tenant_id', 'name', name='uq_roles_tenant_name'),
        Index('ix_roles_tenant', 'tenant_id'),
        Index('ix_roles_tenant_system', 'tenant_id', 'is_system'),
        {"sqlite_autoincrement": True},
    )
    # 📝 CONTRAINTES À AJOUTER DANS ALEMBIC :
    #
    # 1️⃣ UNICITÉ DU NOM PAR TENANT :
    # CREATE UNIQUE INDEX idx_roles_tenant_name ON roles(tenant_id, name);
    # → Empêche deux rôles avec le même nom dans un tenant
    # → Mais permet à différents tenants d'avoir le même nom de rôle
    #
    # 2️⃣ INDEX POUR PERFORMANCE :
    # CREATE INDEX idx_roles_tenant ON roles(tenant_id);
    # → Accélère les requêtes filtrant par tenant_id
    #
    # 3️⃣ INDEX POUR RÔLES SYSTÈME :
    # CREATE INDEX idx_roles_system ON roles(tenant_id, is_system) WHERE is_system = true;
    # → Accélère la recherche des rôles système d'un tenant


# ==============================================================================
# 📚 RÉSUMÉ POUR DÉBUTANT
# ==============================================================================
#
# 🎭 ROLE = Ensemble de permissions qu'on peut assigner à des users
#
# 🎯 CONCEPT RBAC :
# → Au lieu de gérer les permissions user par user
# → On crée des RÔLES avec des permissions
# → On assigne les rôles aux users
# → Changement de permissions = modifier le rôle (tous les users mis à jour automatiquement)
#
# 🏢 MULTI-TENANT :
# - Chaque tenant a ses propres rôles (isolation)
# - Tenant A et Tenant B peuvent avoir des rôles différents
# - "Admin" de Tenant A ≠ "Admin" de Tenant B
#
# 🔑 CHAMPS CLÉS :
# - id (UUID) : Identifiant unique du rôle
# - tenant_id : À quel tenant appartient ce rôle ?
# - name : Nom du rôle (ex: "admin", "editor", "analyst")
# - description : Explication de ce que peut faire ce rôle
# - permissions : Structure JSONB avec les permissions détaillées
# - is_system : true = immuable (système), false = modifiable (custom)
#
# 🔐 PERMISSIONS :
# - Structure flexible en JSONB
# - Plusieurs patterns possibles (liste, niveau, wildcard, hiérarchique)
# - Permet une granularité fine ou simple selon les besoins
#
# 🔗 POSSÈDE :
# - tenant : Le tenant propriétaire
# - users : Tous les users ayant ce rôle
#
# 💡 EXEMPLE CONCRET :
# Role(
#     name="financial_analyst",
#     description="Analyste financier avec accès aux rapports",
#     tenant_id="<uuid du tenant Acme Corp>",
#     is_system=False,  # Rôle custom
#     permissions={
#         "documents": ["read"],
#         "reports": ["read", "write", "export"],
#         "analytics": ["read"],
#         "users": ["read"]
#     }
# )
#
# 🔄 WORKFLOW TYPIQUE :
# 1. Tenant créé → Rôles système créés automatiquement (admin, user, viewer)
# 2. Admin du tenant crée des rôles custom ("analyst", "manager", etc.)
# 3. Admin assigne des rôles aux users
# 4. API vérifie les permissions : can_user_perform_action(user, "documents", "write")
# 5. Si permissions suffisantes → action autorisée, sinon → 403 Forbidden
#
# ==============================================================================