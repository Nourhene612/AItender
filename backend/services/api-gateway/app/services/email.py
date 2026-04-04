# ==============================================================================
# SERVICES/EMAIL.PY — Email service — sera réimplémenté avec SendGrid API v3
# ==============================================================================
#
# 🔄 TRANSITION EN COURS :
# L'ancienne implémentation Resend a été supprimée.
# Cet espace sera utilisé pour l'intégration SendGrid.
#
# ⚙️ FONCTIONS À RÉIMPLÉMENTER :
# - send_invitation_email(to: str, token: str, tenant_name: str) -> bool
# - send_password_reset_email(to: str, token: str) -> bool
# - send_welcome_email(to: str, user_name: str) -> bool
#
# 📋 VARIABLES D'ENVIRONNEMENT REQUISES :
# - SENDGRID_API_KEY: Clé API SendGrid
# - SENDGRID_FROM_EMAIL: Email d'envoi (ex: noreply@tender-ai.com)
# - SENDGRID_FROM_NAME: Nom d'envoi (ex: TenderAI)
#
# 📚 DOCUMENTATION :
# https://docs.sendgrid.com/for-developers/sending-email/api-getting-started
#
# ==============================================================================

import logging

logger = logging.getLogger(__name__)

# TODO: Implémenter avec SendGrid v3
