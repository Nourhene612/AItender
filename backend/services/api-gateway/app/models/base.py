# ==============================================================================
# 🏗️ BASE MODEL - Classe de base pour tous les modèles SQLAlchemy
# ==============================================================================
#
# 🎯 OBJECTIF : Fondation de toute la base de données multi-tenant
#
# Fournit:
# - ⏰ Timestamps automatiques (created_at, updated_at)
# - 🔑 Support multi-tenant avec tenant_id
# - 🛠️ Méthodes utilitaires (to_dict, __repr__)
# - 📦 Configuration SQLAlchemy commune
#
# ==============================================================================

from datetime import datetime
from uuid import uuid4
from sqlalchemy import Column, DateTime, ForeignKey, func
from sqlalchemy.orm import declarative_base
from sqlalchemy.dialects.postgresql import UUID

# ==============================================================================
# 🏗️ BASE DECLARATIVE - Parent de tous les modèles SQLAlchemy
# ==============================================================================
# Tous vos modèles (User, Tenant, Document, etc.) hériteront de cette base
Base = declarative_base()


# ==============================================================================
# ⏰ TIMESTAMP MIXIN - Ajoute des timestamps automatiques
# ==============================================================================
class TimestampMixin:
    """
    Mixin pour ajouter des timestamps à tous les modèles
    
    🤔 C'est quoi un Mixin ?
    → Une classe qu'on peut "mélanger" avec d'autres pour ajouter des fonctionnalités
    → Comme ajouter des épices à une recette
    
    Colonnes ajoutées:
    - created_at : Date de création (JAMAIS modifiée)
    - updated_at : Date de modification (mise à jour automatiquement)
    """
    
    # 📅 DATE DE CRÉATION
    created_at = Column(
        DateTime(timezone=True),           # Type : DateTime avec fuseau horaire
        nullable=False,                     # Obligatoire
        server_default=func.now(),          # PostgreSQL remplit automatiquement
        comment="Date de création de l'enregistrement"
    )
    
    # 🔄 DATE DE DERNIÈRE MODIFICATION
    updated_at = Column(
        DateTime(timezone=True),           # Type : DateTime avec fuseau horaire
        nullable=False,                     # Obligatoire
        server_default=func.now(),          # Valeur initiale = maintenant
        onupdate=func.now(),                # ⚡ Se met à jour automatiquement lors des UPDATE
        comment="Date de dernière modification"
    )


# ==============================================================================
# 🏢 TENANT MIXIN - Support du multi-tenancy (isolation par client)
# ==============================================================================
class TenantMixin:
    """
    Mixin pour ajouter l'isolation multi-tenant
    
    🎯 Multi-tenancy = Plusieurs clients utilisent la MÊME base de données
       mais chaque client voit SEULEMENT ses propres données
    
    Exemple concret:
    → Entreprise A : tenant_id = "uuid-aaa"
    → Entreprise B : tenant_id = "uuid-bbb"
    → Documents de A sont invisibles pour B (grâce au RLS PostgreSQL)
    
    🔐 Sécurité :
    - Row-Level Security (RLS) filtre automatiquement par tenant_id
    - Impossible d'accéder aux données d'un autre tenant
    """
    
    # 🔑 ID DU TENANT PROPRIÉTAIRE
    tenant_id = Column(
        UUID(as_uuid=True),                # Type UUID pour IDs uniques
        ForeignKey("tenants.id", ondelete="CASCADE"),
        nullable=False,                     # Obligatoire : chaque ligne appartient à un tenant
        index=True,                         # 🚀 Index pour accélérer les requêtes WHERE tenant_id = X
        comment="ID du tenant propriétaire (pour isolation RLS)"
    )


# ==============================================================================
# 🧱 BASE MODEL - Modèle de base SANS multi-tenancy
# ==============================================================================
class BaseModel(Base, TimestampMixin):
    """
    Modèle de base avec timestamps uniquement
    
    🎯 Utilisation :
    → Tables qui ne nécessitent PAS d'isolation par tenant
    → Exemples : Configuration système, tables de référence, logs globaux
    
    📦 Inclut automatiquement :
    - created_at (de TimestampMixin)
    - updated_at (de TimestampMixin)
    - to_dict() (méthode utilitaire)
    - __repr__() (pour le debugging)
    """
    __abstract__ = True  # ⚠️ Pas de table créée - juste un modèle de base
    
    # 📤 CONVERTIR EN DICTIONNAIRE (pour les réponses API JSON)
    def to_dict(self):
        """
        Convertit l'objet SQLAlchemy en dictionnaire Python
        
        🎯 Utilité : Transformer les modèles en JSON pour l'API
        
        Exemple :
            user = User(id=1, email="user@example.com")
            user.to_dict()  
            # → {"id": 1, "email": "user@example.com", "created_at": "2026-02-10..."}
        
        ⚠️ Attention : Les relations ne sont pas incluses automatiquement
        """
        return {
            column.name: getattr(self, column.name)
            for column in self.__table__.columns
        }
    
    # 🖨️ REPRÉSENTATION STRING (pour le debugging)
    def __repr__(self):
        """
        Affichage lisible du modèle
        
        🎯 Utilité : Debugging et logs
        
        Exemple :
            print(user)  # → <User(id=123)>
            au lieu de : <app.models.user.User object at 0x7f8b9c>
        """
        pk_value = getattr(self, 'id', 'N/A')
        return f"<{self.__class__.__name__}(id={pk_value})>"


# ==============================================================================
# 🏢 TENANT MODEL - Modèle de base AVEC multi-tenancy
# ==============================================================================
class TenantModel(BaseModel, TenantMixin):
    """
    Modèle de base multi-tenant avec timestamps
    
    🎯 Utilisation :
    → 95% de vos modèles utiliseront cette classe
    → TOUTES les tables nécessitant l'isolation par tenant
    → Exemples : User, Document, Tender, Proposal, etc.
    
    📦 Inclut automatiquement :
    - tenant_id (de TenantMixin) → pour l'isolation
    - created_at (de TimestampMixin) → date de création
    - updated_at (de TimestampMixin) → date de modification
    - to_dict() (de BaseModel) → conversion JSON
    - __repr__() (de BaseModel) → debugging
    
    ✅ Dans vos modèles enfants :
    
    class User(TenantModel):
        __tablename__ = "users"
        
        id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
        email = Column(String, unique=True, nullable=False)
        # ... autres colonnes
    
    → User aura automatiquement : id, tenant_id, created_at, updated_at
    """
    __abstract__ = True  # ⚠️ Modèle abstrait - pas de table créée


