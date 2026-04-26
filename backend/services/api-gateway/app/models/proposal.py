# ==============================================================================
# MODEL: PROPOSAL - 📋 Propositions générées à partir de documents
# ==============================================================================
#
# 🎯 RÔLE :
# Représente une proposition/recommandation générée automatiquement ou manuellement
# À partir d'un document source (appel d'offres, RFP)
#
# 🔄 WORKFLOW :
# 1. Document uploaded → status = UPLOADED
# 2. LLM analyzes document content → classement, recommandations
# 3. Proposal generated → status = draft
# 4. User edits/refines → status = edited
# 5. Final approval → status = approved
# 6. Export to PDF → storage_path set
#
# 🔐 SÉCURITÉ :
# - Isolation multi-tenant via tenant_id
# - Versioning: plusieurs versions possibles (v1, v2, etc.)
# - Soft-delete via is_deleted
# - Audit trail: created_by, updated_at
#
# 💾 STOCKAGE :
# - content: Texte en mémoire (DB)
# - storage_path: PDF/document exporté (MinIO)

from uuid import uuid4
from sqlalchemy import Column, String, Integer, ForeignKey, Boolean, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from .base import TenantModel


class Proposal(TenantModel):
    """
    Modèle pour les propositions générées
    
    🎯 IMPORTANCE DANS LE SYSTÈME :
    - Output du système : recommandations générées à partir de documents
    - Éditable par utilisateurs : versions, annotations
    - Exportable : PDF, Word, etc.
    - Versionnée : v1, v2, v3... pour suivi des modifications
    
    📊 PIPELINE :
    1. Document uploaded → DocumentService
    2. NLP Analysis → ProposalGenerator
    3. LLM generates content → Proposal.create(document_id, content)
    4. User edits → Proposal.update(status="edited", version=2)
    5. Export → Proposal.update(storage_path="s3://...")
    
    🔑 Champs principaux:
    - id: UUID unique de la proposition
    - tenant_id: Tenant propriétaire (isolation multi-tenant)
    - document_id: Document source (FK)
    - created_by: User qui a créé/initialisé (nullable: system-generated)
    - title: Titre de la proposition (pour affichage)
    - content: Corps de la proposition (texte MD/HTML)
    - storage_path: MinIO/S3 path du PDF exporté (nullable)
    - status: draft, edited, approved, rejected, exported
    - version: Numéro de version (1, 2, 3...)
    - metadata: Flex fields (llm_model, generation_time_ms, etc.)
    - is_deleted: Soft-delete
    """
    
    __tablename__ = "proposals"
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
        comment="Identifiant unique de la proposition"
    )
    # `tenant_id` vient de TenantModel (hérité)
    # `created_at` et `updated_at` viennent de TenantModel (hérité)
    
    # ==========================================================================
    # 🔗 RELATIONS
    # ==========================================================================
    
    document_id = Column(
        UUID(as_uuid=True),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        comment="Document source (parent) dont la proposition est générée"
    )
    # CASCADE = Si document supprimé, la proposition est aussi supprimée
    
    created_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
        comment="User qui a créé la proposition (NULL si générée automatiquement par système)"
    )
    # SET NULL = Si user supprimé, on garde la trace que qq'un l'a créée
    
    # ==========================================================================
    # 📝 CONTENU
    # ==========================================================================
    
    title = Column(
        String(500),
        nullable=False,
        comment="Titre de la proposition (pour affichage dans l'UI)"
    )
    # 📄 TITRE :
    # Exemples : "Proposition de réponse à l'appel d'offre XYZ"
    #            "Recommandations de conformité"
    #            "Analyse préliminaire"
    
    content = Column(
        Text,
        nullable=True,
        comment="Contenu texte de la proposition (Markdown ou HTML)"
    )
    # 📝 CONTENU :
    # → Texte principal éditable par l'utilisateur
    # → Format : Markdown ou HTML (à définir)
    # → Peut être NULL si seulement exported (storage_path set)
    # → Éditable : users peuvent modifier avant export/approval
    
    storage_path = Column(
        String(500),
        nullable=True,
        comment="MinIO/S3 path du fichier exporté (PDF, DOCX, etc.)"
    )
    # 🗄️ CHEMIN D'EXPORT :
    # → Set quand la proposition est exportée en PDF/DOCX
    # → Exemple : "s3://tenderai-bucket/tenants/123/proposals/456.pdf"
    # → NULL si non encore exporté
    # → Permet download du fichier généré
    
    # ==========================================================================
    # ⚙️ STATUS & VERSIONING
    # ==========================================================================
    
    status = Column(
        String(50),
        nullable=False,
        default="draft",
        comment="Workflow: draft → edited → approved (ou rejected, exported)"
    )
    # 🟡 STATUS WORKFLOW :
    # - draft: Proposé par système, avant édition
    # - edited: Utilisateur a modifié
    # - approved: Validé par utilisateur
    # - rejected: Utilisateur a rejeté
    # - exported: Exporté en fichier
    #
    # 💡 UTILISATION :
    # - UI affiche uniquement "approved" ou affiche toutes les versions ?
    # - Workflow: draft → edited → approved → exported
    
    version = Column(
        Integer,
        nullable=False,
        default=1,
        comment="Numéro de version (1, 2, 3... pour suivi des modifications)"
    )
    # 📈 VERSIONING :
    # → v1: Version initiale générée
    # → v2: User modifie et sauvegarde
    # → v3: System régénère après document change
    # → Permet audit trail et rollback
    
    # ==========================================================================
    # 🔧 MÉTADONNÉES FLEXIBLES
    # ==========================================================================
    
    custom_metadata = Column(
        "metadata",
        JSONB,
        nullable=True,
        default=dict,
        server_default="'{}'::jsonb",
        comment="Custom metadata: llm_model, generation_time_ms, confidence, review_notes"
    )
    # 🔧 MÉTADONNÉES :
    # Exemples :
    # {
    #   "llm_model": "gpt-4",
    #   "generation_time_ms": 2345,
    #   "confidence": 0.87,
    #   "languages": ["fr", "en"],
    #   "review_notes": "Checked against compliance rules",
    #   "exported_format": "pdf"
    # }
    
    # ==========================================================================
    # 🗑️ SOFT DELETE
    # ==========================================================================
    
    is_deleted = Column(
        Boolean,
        nullable=False,
        default=False,
        comment="Soft-delete (suppression logique, restorable)"
    )
    # 🗑️ SUPPRESSION LOGIQUE :
    # → Marqué quand user supprime la proposition
    # → Peut être restaurée
    # → Permet audit trail
