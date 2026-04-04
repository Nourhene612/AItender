# ==============================================================================
# MODEL: API KEY — Clés API pour authentification service-to-service
# ==============================================================================
#
# 🎯 OBJECTIF :
# Permet aux services externes et scripts d'accéder à l'API sans JWT
# (ex: scripts Python, webhooks, intégrations)
#
# 🔐 SÉCURITÉ CRITIQUE :
# - La clé COMPLÈTE est générée UNE SEULE FOIS et affichée au client
# - On stocke UNIQUEMENT un hash Argon2id + le prefix (début de la clé)
# - Jamais de log de la clé complète, seulement du prefix
# - Revocation immédiate possible via revoked_at
#
# 📋 COLONNES :
# - id: UUID unique
# - tenant_id: Isolation multi-tenant
# - user_id: Utilisateur qui a créé la clé
# - name: Nom donné par l'utilisateur (ex: "Mon script Python")
# - key_prefix: 12 premiers caractères de la clé (affiché publiquement)
# - key_hash: Hash Argon2id de la clé complète
# - permissions: Array de scopes (["documents:read", "proposals:write"])
# - expires_at: Expiration optionnelle
# - revoked_at: NULL = active, non-NULL = revoked
# - last_used_at: Pour détection d'inactivité
# - created_at: Timestamp de création

from uuid import uuid4
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Index, func
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship
from .base import TenantModel

class APIKey(TenantModel):
    """
    Modèle pour les clés API (authentification service-to-service)
    
    🔐 SÉCURITÉ :
    - Clé complète = "sk_live_" + secrets.token_urlsafe(32) (~256 bits)
    - Prefix = les 12 premiers caractères (sk_live_abc1)
    - Hash = Argon2id(clé complète) — stocké en DB
    - Jamais la clé complète en DB ni dans les logs
    
    🏢 MULTI-TENANT :
    - Chaque clé appartient à UN tenant
    - Filtrage automatique via RLS PostgreSQL
    
    📋 SCOPES :
    - documents:read        — Lire les documents
    - documents:write       — Créer/modifier les documents
    - proposals:read        — Lire les propositions
    - proposals:generate    — Générer des propositions
    - compliance:check      — Exécuter les vérifications de conformité
    """
    
    __tablename__ = "api_keys"
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
        comment="Identifiant unique de la clé"
    )
    # ⚠️ tenant_id et created_at/updated_at viennent de TenantModel
    
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        comment="User qui a créé cette clé"
    )
    
    # ==========================================================================
    # 📝 METADATA — Information affichée au client
    # ==========================================================================
    
    name = Column(
        String(255),
        nullable=False,
        comment="Nom ami (ex: 'Mon script Python', 'Webhook Zapier')"
    )
    
    # ==========================================================================
    # 🔐 SÉCURITÉ — Données de la clé (jamais complètes)
    # ==========================================================================
    
    key_prefix = Column(
        String(12),
        nullable=False,
        comment="Prefix de la clé affiché (ex: 'sk_live_abc1') — 12 caractères du début"
    )
    
    key_hash = Column(
        String(255),
        nullable=False,
        unique=True,
        comment="Hash Argon2id de la clé complète (jamais stocker la clé)"
    )
    
    # ==========================================================================
    # 🔒 PERMISSIONS & SCOPES
    # ==========================================================================
    
    permissions = Column(
        ARRAY(String),
        nullable=False,
        server_default='{}',
        comment="Array de scopes : [\"documents:read\", \"proposals:generate\"]"
    )
    
    # ==========================================================================
    # ⏰ TIMELINE — État et utilisation
    # ==========================================================================
    
    expires_at = Column(
        DateTime(timezone=True),
        nullable=True,
        comment="Expiration optionnelle (NULL = jamais)"
    )
    
    revoked_at = Column(
        DateTime(timezone=True),
        nullable=True,
        comment="NULL = active, non-NULL = révoquée à ce moment"
    )
    
    last_used_at = Column(
        DateTime(timezone=True),
        nullable=True,
        comment="Dernier usage (pour détection d'inactivité)"
    )
    # ⚠️ created_at et updated_at viennent de TenantModel
    
    # ==========================================================================
    # 🔗 RELATIONSHIPS
    # ==========================================================================
    
    user = relationship(
        "User",
        foreign_keys=[user_id]
    )
    
    # ==========================================================================
    # 📋 TABLE METADATA & INDEXES
    # ==========================================================================
    
    __table_args__ = (
        Index('idx_api_keys_tenant_id', 'tenant_id'),
        Index('idx_api_keys_user_id', 'user_id'),
        Index('idx_api_keys_key_prefix', 'key_prefix'),
        Index('idx_api_keys_key_hash', 'key_hash'),
        Index('idx_api_keys_status', 'revoked_at', 'expires_at'),
        Index('idx_api_keys_tenant_status', 'tenant_id', 'revoked_at'),
        Index('idx_api_keys_last_used_at', 'last_used_at'),
    )
    
    # ==========================================================================
    # 🛠️ UTILITY METHODS
    # ==========================================================================
    
    def is_active(self) -> bool:
        """Vérifier si la clé est active (non révoquée et non expirée)"""
        from datetime import timezone
        now = datetime.now(timezone.utc)
        
        # Révoquée ?
        if self.revoked_at is not None:
            return False
        
        # Expirée ?
        if self.expires_at is not None and self.expires_at < now:
            return False
        
        return True
    
    def is_revoked(self) -> bool:
        """Vérifier si la clé a été révoquée"""
        return self.revoked_at is not None
    
    def is_expired(self) -> bool:
        """Vérifier si la clé a expiré"""
        if self.expires_at is None:
            return False
        
        from datetime import timezone
        return self.expires_at < datetime.now(timezone.utc)
