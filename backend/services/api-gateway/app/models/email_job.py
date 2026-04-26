# ==============================================================================
# MODEL: EMAIL_JOB — 📧 Système de gestion des emails asynchrones
# ==============================================================================
#
# 🎯 RÔLE :
# Queue persistante pour envoyer des emails via Resend API
# Traitement toutes les 30s par APScheduler (HTTP POST)
#
# 🔐 SÉCURITÉ :
# - RLS activé pour isolation multi-tenant
# - Confidentialité des adresses email
# - Audit trail complet des envois
#
# 💼 ARCHITECTURE :
# - Table durable (PostgreSQL) au lieu de Redis
# - Retry automatique avec backoff exponentiel (1m, 5m, 30m)
# - Traitement par scheduler externe (pas de tâche longue en FastAPI)

from enum import Enum
from uuid import uuid4
from sqlalchemy import (
    Column, String, DateTime, Integer, Text, 
    Index, Enum as SQLEnum
)
from sqlalchemy.dialects.postgresql import UUID
from .base import TenantModel


# ==============================================================================
# 📋 ENUMS - Types d'emails et états de traitement
# ==============================================================================

class EmailJobType(str, Enum):
    """Types d'emails supportés par le système"""
    PASSWORD_RESET = "password_reset"           # P0: Réinitialisation mot de passe
    INVITATION = "invitation"                   # P0: Invitation utilisateur
    EMAIL_VERIFICATION = "email_verification"   # P1: Vérification email post-registration
    TOTP_CONFIRMATION = "totp_confirmation"     # P1: Confirmation 2FA
    WELCOME_EMAIL = "welcome_email"             # P2: Email de bienvenue


class EmailJobStatus(str, Enum):
    """États du traitement de l'email"""
    PENDING = "pending"   # En attente de traitement
    SENT = "sent"         # Envoyé avec succès
    FAILED = "failed"     # Échec définitif (3 tentatives épuisées)


# ==============================================================================
# MODEL: EMAIL_JOB
# ==============================================================================

class EmailJob(TenantModel):
    """
    Modèle EmailJob - Queue persistante pour courriers électroniques
    
    🤔 C'est quoi une EmailJob ?
    → Enregistrement représentant un email à envoyer ou traité
    → Permet le traitement asynchrone via scheduler externe
    
    📊 EXEMPLE CONCRET :
    - password_reset → Lien de réinitialisation + token
    - invitation → Lien d'activation + token
    - totp_confirmation → Code 2FA envoyé par email
    - welcome_email → Bienvenue dans TenderAI
    
    🏢 MULTI-TENANT :
    - Chaque email est lié à un tenant via tenant_id
    - RLS garantit qu'un user ne voit que ses propres emails
    
    ♻️ RETRY AUTOMATIQUE :
    - Tentatives max : 3
    - Backoff exponentiel : 1 min, 5 min, 30 min
    - Erreurs capturées dans error_message pour debugging
    
    🕐 ÉTAT PROCESSING :
    - status='pending' AND next_retry_at IS NULL → Envoyer maintenant
    - status='pending' AND next_retry_at <= now() → Retry
    - status='sent' → Succès, archivé
    - status='failed' → Échec définitif (3 tentatives), archivé
    
    📨 ARCHITECTURE DÉTAIL :
    1. Endpoint crée EmailJob avec status='pending'
    2. Scheduler: SELECT WHERE status='pending' AND (next_retry_at IS NULL OR <= now())
    3. Resend.emails.send() via HTTP
    4. Succès → status='sent', sent_at=now()
    5. Échec → attempts++, next_retry_at = now() + backoff
    6. Après 3 échecs → status='failed', error_message capturée
    
    🔑 Champs principaux:
    - id: UUID unique
    - tenant_id: À quel tenant appartient cet email ?
    - job_type: password_reset | invitation | totp_confirmation | welcome_email
    - recipient_email: Adresse cible
    - subject: Sujet du mail
    - html_body: Contenu HTML pré-rendu
    - status: pending | sent | failed
    - attempts: Nombre de tentatives (0-3)
    - next_retry_at: NULL=envoyer maintenant, ou timestamp pour retry
    - sent_at: Timestamp du succès
    - error_message: Message d'erreur (pour debugging)
    - created_at: Timestamp création (hérité de TenantModel)
    - updated_at: Timestamp dernière modif (hérité de TenantModel)
    """
    
    __tablename__ = "email_jobs"  # 📊 Table PostgreSQL
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
        comment="Email job ID"
    )
    
    
    
    job_type = Column(
        SQLEnum(EmailJobType, values_callable=lambda x: [e.value for e in x]),
        nullable=False,
        comment="Type of email: password_reset, invitation, totp_confirmation, welcome_email"
    )
    
    recipient_email = Column(
        String(255),
        nullable=False,
        comment="Target email address"
    )
    
    subject = Column(
        String(255),
        nullable=False,
        comment="Email subject line"
    )
    
    html_body = Column(
        Text(),
        nullable=False,
        comment="HTML email content with dynamic placeholders resolved"
    )
    
    # ==========================================================================
    # 📊 ÉTAT DE TRAITEMENT
    # ==========================================================================
    
    status = Column(
        SQLEnum(EmailJobStatus, values_callable=lambda x: [e.value for e in x]),
        nullable=False,
        default=EmailJobStatus.PENDING,
        comment="Processing status: pending, sent, failed"
    )
    
    attempts = Column(
        Integer,
        nullable=False,
        default=0,
        comment="Number of send attempts (max 3)"
    )
    
    # ==========================================================================
    # ⏱️ TIMESTAMPS DE TRAITEMENT
    # ==========================================================================
    
    next_retry_at = Column(
        DateTime(timezone=True),
        nullable=True,
        comment="Null = send now, or timestamp for retry (exponential backoff: 1m, 5m, 30m)"
    )
    
    sent_at = Column(
        DateTime(timezone=True),
        nullable=True,
        comment="Timestamp when successfully sent (status=sent)"
    )
    
    error_message = Column(
        Text(),
        nullable=True,
        comment="Failure reason for debugging (status=failed)"
    )
    
    # ==========================================================================
    # 🔍 INDEXES pour performance
    # ==========================================================================
    
    __table_args__ = (
        # Critical: selector pattern pour scheduler job processing
        Index(
            "ix_email_jobs_status_retry_at",
            "status",
            "next_retry_at"
        ),
        
        # Fast lookup par destinataire pour duplicate prevention
        Index(
            "ix_email_jobs_tenant_recipient",
            "tenant_id",
            "recipient_email"
        ),
        
        # Temporal query pour audit/analytics
        Index(
            "ix_email_jobs_created_at",
            "created_at"
        ),
    )
