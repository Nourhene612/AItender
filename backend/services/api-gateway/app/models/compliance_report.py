# ==============================================================================
# MODEL: COMPLIANCE REPORT - ✅ Rapports de conformité
# ==============================================================================
#
# 🎯 RÔLE :
# Représente un rapport de conformité générée automatiquement par le système
# Analyse un document contre des règles de conformité
# Génère un score, des findings, et des recommandations
#
# 🔄 WORKFLOW :
# 1. Document uploaded → status = UPLOADED
# 2. Compliance checker runs → analyzes against rules
# 3. Report generated → Findings extracted
# 4. Compliance score calculated (0-100%)
# 5. Report stored with details (PASS, FLAGS, WARNINGS)
#
# 🔐 SÉCURITÉ :
# - Isolation multi-tenant via tenant_id
# - Audit trail: generated_by (user/system), created_at
# - Soft-delete via soft delete pattern
# - Immutable: reports are append-only
#
# 🎯 OUTPUT :
# - summary: High-level overview (JSON object)
# - findings: List of issues found (JSON array)
# - compliance_score: 0-100 (float)
# - status: pending, completed, error

from uuid import uuid4
from sqlalchemy import Column, String, ForeignKey, Float
from sqlalchemy.dialects.postgresql import UUID, JSONB
from .base import TenantModel


class ComplianceReport(TenantModel):
    """
    Modèle pour les rapports de conformité
    
    🎯 IMPORTANCE DANS LE SYSTÈME :
    - Output du système : vérification automatique de conformité
    - Basé sur règles métier (RGPD, normes sectorielles, etc.)
    - Scoring : % de conformité (0-100)
    - Findings : liste des problèmes détectés
    - Audit trail : qui a généré, quand, comment
    
    📊 PIPELINE :
    1. Document uploaded → DocumentService
    2. Compliance checker → ComplianceEngine
    3. Compares against rules → generates findings
    4. Calculates compliance_score
    5. Stores report → ComplianceReport.create()
    6. User views findings → decides on actions
    
    🔑 Champs principaux:
    - id: UUID unique du rapport
    - tenant_id: Tenant propriétaire (isolation multi-tenant)
    - document_id: Document analysé (FK)
    - summary: Résumé des résultats (JSONB object)
    - findings: Liste détaillée des non-conformités (JSONB array)
    - compliance_score: Score (0-100) - % de conformité
    - status: pending, completed, error
    - generated_by: Nom du système/user qui a généré
    - metadata: Flex fields (engine_version, rules_version, etc.)
    """
    
    __tablename__ = "compliance_reports"
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
        comment="Identifiant unique du rapport de conformité"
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
        comment="Document analysé (parent)"
    )
    # CASCADE = Si document supprimé, le rapport est aussi supprimé
    
    # ==========================================================================
    # 📊 RÉSULTATS DE CONFORMITÉ
    # ==========================================================================
    
    summary = Column(
        JSONB,
        nullable=True,
        default=dict,
        server_default="'{}'::jsonb",
        comment="Résumé des résultats: total_checks, passed, failed, warnings"
    )
    # 📈 RÉSUMÉ :
    # Exemple :
    # {
    #   "total_checks": 42,
    #   "passed": 38,
    #   "failed": 2,
    #   "warnings": 2,
    #   "overall_status": "PASS_WITH_WARNINGS",
    #   "audit_info": {...}
    # }
    
    findings = Column(
        JSONB,
        nullable=True,
        default=list,
        server_default="'[]'::jsonb",
        comment="Array de findings détaillées (violations, warnings, etc.)"
    )
    # 🔍 FINDINGS DÉTAILLÉES :
    # Exemple :
    # [
    #   {
    #     "rule_id": "RGPD-001",
    #     "severity": "HIGH",
    #     "title": "Missing data subject consent",
    #     "description": "No evidence of explicit consent for data processing",
    #     "location": "Section 2.3, Line 45",
    #     "remediation": "Add explicit consent clause",
    #     "references": ["RGPD Article 7"]
    #   },
    #   {
    #     "rule_id": "SEC-045",
    #     "severity": "MEDIUM",
    #     "title": "Weak cryptography recommendation",
    #     "description": "Document mentions SHA-1, recommend SHA-256+",
    #     "location": "Appendix A"
    #   }
    # ]
    
    compliance_score = Column(
        Float,
        nullable=True,
        comment="Score de conformité (0.0 = non-conforme, 100.0 = conforme)"
    )
    # 📊 SCORE :
    # Calcul : (checks_passed / total_checks) * 100
    # Exemple : 38/42 * 100 = 90.5%
    # NULL si rapport incomplete ou error
    # Seuils typiques :
    # - 0-50: FAIL (non-conforme)
    # - 50-75: PASS_WITH_WARNINGS
    # - 75-100: PASS (conforme)
    
    status = Column(
        String(50),
        nullable=False,
        default="pending",
        comment="Workflow: pending → completed (ou error)"
    )
    # 🟡 STATUS :
    # - pending: Analyse en cours
    # - completed: Rapport généré (avec ou sans errors)
    # - error: Erreur lors de l'analyse
    
    generated_by = Column(
        String(100),
        nullable=True,
        comment="Système/Engine qui a généré le rapport (ex: 'compliance_engine_v2.1')"
    )
    # 🔧 GÉNÉRATEUR :
    # Exemples : "compliance_engine_v2.1", "manual_review", "ldap_audit_service"
    # Permet tracking d'où vient le rapport et quelle version a été utilisée
    
    # ==========================================================================
    # 🔧 MÉTADONNÉES FLEXIBLES
    # ==========================================================================
    
    custom_metadata = Column(
        "metadata",
        JSONB,
        nullable=True,
        default=dict,
        server_default="'{}'::jsonb",
        comment="Custom metadata: engine_version, rules_version, processing_time_ms"
    )
    # 🔧 MÉTADONNÉES :
    # Exemples :
    # {
    #   "engine_version": "2.1.0",
    #   "rules_version": "2026-04-10",
    #   "processing_time_ms": 3456,
    #   "rules_applied": ["RGPD", "GDPR", "SEC", "HIPAA"],
    #   "document_checksum": "sha256:abc123...",
    #   "confidence": 0.95,
    #   "error_messages": null
    # }
