# ==============================================================================
# MODEL: COMPANY ASSET - 📦 Ressources/Actifs de l'entreprise
# ==============================================================================
#
# 🎯 RÔLE :
# Représente une ressource/actif appartenant à une entreprise (tenant)
# Documents, fichiers, templates, guidelines, etc.
# Flexible pour supporter multimodal content (texte, fichiers, métadonnées)
#
# 🔄 USAGE :
# - Knowledge base interne : policies, guidelines, templates
# - Référentiels : taxonomies, listes de codes, normes
# - Content library : documents template, exemples
# - Reusable assets : modèles de réponse, brouillons standards
#
# 🔐 SÉCURITÉ :
# - Isolation multi-tenant via tenant_id
# - Contrôle d'accès : is_public (privé par défaut)
# - Soft-delete : deleted_at (audit et recovery)
# - Création/modification tracking : created_by, updated_by
# - Tags : Catégorisation pour recherche et découverte

from uuid import uuid4
from sqlalchemy import Column, String, BigInteger, ForeignKey, Boolean, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY
from .base import TenantModel


class CompanyAsset(TenantModel):
    """
    Modèle pour les actifs/ressources de l'entreprise
    
    🎯 IMPORTANCE DANS LE SYSTÈME :
    - Knowledge base centralisée : guidelines, policies, templates
    - Reusable components : brouillons, réponses template
    - Reference data : codes, taxonomies, normes
    - Collaboration: partage de ressources entre users
    
    📊 EXEMPLES D'USAGE :
    1. POLICY DOCUMENT
       kind: "policy"
       title: "Data Protection Policy 2026"
       content: "..." (texte de la policy)
       tags: ["RGPD", "privacy", "mandatory"]
       
    2. RESPONSE TEMPLATE
       kind: "template"
       title: "Standard Response to RFP"
       content: "..." (template texte)
       is_public: false (private per user)
       
    3. CODE REFERENCE
       kind: "code_list"
       title: "Payment Method Codes"
       content: "..." (JSON array de codes)
       is_public: true (shared across company)
       
    4. FILE LIBRARY
       kind: "document"
       title: "Standard Services Agreement"
       file_uri: "s3://bucket/assets/agreement.pdf"
       file_type: "application/pdf"
       file_size_bytes: 245632
    
    🔑 Champs principaux:
    - id: UUID unique de l'actif
    - tenant_id: Tenant propriétaire (isolation multi-tenant)
    - kind: Type d'actif (document, template, policy, code_list, etc.)
    - title: Nom affichable
    - description: Description longue (optionnel)
    - content: Contenu texte (optionnel)
    - file_uri: Lien vers fichier cloud (optionnel)
    - file_type, file_size_bytes: Métadonnées de fichier
    - tags: Tags pour catégorisation
    - is_active, is_public: Contrôle d'accès et visibilité
    - created_by, updated_by: Audit trail
    - metadata: Flex fields additionnelles
    """
    
    __tablename__ = "company_asset"
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
        comment="Identifiant unique de l'actif"
    )
    # `tenant_id` vient de TenantModel (hérité)
    # `created_at` et `updated_at` viennent de TenantModel (hérité)
    
    # ==========================================================================
    # 📝 CLASSIFICATION
    # ==========================================================================
    
    kind = Column(
        String(50),
        nullable=False,
        comment="Type d'actif: document, template, policy, code_list, guideline, other"
    )
    # 🏷️ TYPE D'ACTIF :
    # Exemples : "policy", "template", "document", "code_list", "guideline"
    # Permet filtrage et présentation différente par type
    
    title = Column(
        Text,
        nullable=False,
        comment="Titre affichable de l'actif"
    )
    # 📄 TITRE :
    # Exemples : "Data Protection Policy 2026"
    #            "Standard RFP Response Template"
    #            "Payment Method Codes"
    
    description = Column(
        Text,
        nullable=True,
        comment="Description longue (optionnel)"
    )
    # 📝 DESCRIPTION :
    # Résumé détaillé pour aider utilisateurs à trouver l'actif
    
    # ==========================================================================
    # 📂 CONTENU
    # ==========================================================================
    
    content = Column(
        Text,
        nullable=True,
        comment="Contenu texte de l'actif (policy texte, template, JSON data, etc.)"
    )
    # 📝 CONTENU TEXTE :
    # Peut être MD, HTML, JSON, plaintext, etc.
    # NULL si contenu stocké uniquement en fichier (voir file_uri)
    
    file_uri = Column(
        Text,
        nullable=True,
        comment="Chemin fichier cloud (S3/MinIO): s3://bucket/path/file.pdf"
    )
    # 🗄️ FICHIER CLOUD :
    # Exemples : "s3://tenderai-bucket/assets/agreement.pdf"
    #            "minio://assets/guideline.docx"
    # NULL si contenu stocké en 'content' (texte)
    
    # ==========================================================================
    # 📊 FILE METADATA
    # ==========================================================================
    
    file_type = Column(
        String(50),
        nullable=True,
        comment="MIME type: application/pdf, text/plain, image/png, etc."
    )
    # 📄 MIME TYPE :
    # Standards IANA : application/pdf, text/plain, etc.
    # Utilisé pour UI (afficher l'icône appropriée)
    
    file_size_bytes = Column(
        BigInteger,
        nullable=True,
        comment="Taille du fichier en bytes (pour quota et display)"
    )
    # 📏 TAILLE :
    # En bytes (pas MB/GB)
    # Utilisé pour : quota tracking, UI display "245 KB"
    
    # ==========================================================================
    # 🏷️ TAGS & CATEGORIZATION
    # ==========================================================================
    
    tags = Column(
        ARRAY(String),
        nullable=True,
        comment="Tags pour catégorisation et recherche"
    )
    # 🏷️ TAGS :
    # Array de strings : ["RGPD", "privacy", "mandatory", "2026"]
    # Permet search : filtrer par tag
    # Utilisé pour discovery et categorization
    
    # ==========================================================================
    # 🔐 CONTRÔLE D'ACCÈS & VISIBILITÉ
    # ==========================================================================
    
    is_active = Column(
        Boolean,
        nullable=False,
        default=True,
        comment="Actif et visible (vs archived/inactive)"
    )
    # ✅ STATUT ACTIF :
    # true = visible dans listings / usable
    # false = archivé / retiré de circulation
    
    is_public = Column(
        Boolean,
        nullable=False,
        default=False,
        comment="Public (shared across company) vs private (user only)"
    )
    # 🔓 VISIBILITÉ :
    # true = Visible pour tous les users du tenant
    # false = Privé, visible seulement pour creator/specific users
    # Défaut: private (security first)
    
    # ==========================================================================
    # 👤 AUDIT TRAIL
    # ==========================================================================
    
    created_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        comment="User qui a créé cet actif"
    )
    # 👤 CRÉATION :
    # FK to users.id, nullable pour cas système
    
    updated_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        comment="Dernier user à modifier cet actif"
    )
    # ✏️ MODIFICATION :
    # FK to users.id, SET NULL si user supprimé
    
    # ==========================================================================
    # 🗑️ SOFT DELETE
    # ==========================================================================
    
    deleted_at = Column(
        DateTime(timezone=True),
        nullable=True,
        comment="TIMESTAMP quand l'actif a été supprimé (NULL = actif, non supprimé)"
    )
    # 🗑️ SOFT DELETE :
    # NULL = actif (à inclure dans listings)
    # NOT NULL = supprimé (~logiquement)
    # Permet recovery et audit trail
    # Query : WHERE deleted_at IS NULL
    
    # ==========================================================================
    # 🔧 MÉTADONNÉES FLEXIBLES
    # ==========================================================================
    
    custom_metadata = Column(
        "metadata",
        JSONB,
        nullable=False,
        default=dict,
        server_default="'{}'::jsonb",
        comment="Custom metadata: version, category, source, custom fields"
    )
    # 🔧 MÉTADONNÉES :
    # Exemples :
    # {
    #   "version": "2.1.0",
    #   "category": "compliance",
    #   "source": "legal_team",
    #   "approval_status": "approved",
    #   "reviewer": "compliance@example.com",
    #   "review_date": "2026-04-10",
    #   "custom_fields": {
    #     "department": "Legal",
    #     "owner_email": "owner@example.com",
    #     "review_frequency": "annual"
    #   }
    # }
