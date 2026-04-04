# ==============================================================================
# app/scheduler/scheduler.py — APScheduler Background Tasks
# ==============================================================================
#
# 🎯 RÔLE :
# Gère les tâches récurrentes (APScheduler 3.10+) :
# - Rotation des clés EdDSA chaque nuit à 2h UTC
#
# 📋 INTÉGRATION :
# - Démarré dans le lifespan FastAPI (startup)
# - Arrêté proprement au shutdown
# - Pas de Celery (hors du stack TenderAI)
#
# ==============================================================================

import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from datetime import timezone

logger = logging.getLogger(__name__)

scheduler = BackgroundScheduler()


def start_scheduler() -> None:
    """
    Démarre le scheduler APScheduler avec les jobs configurés.
    
    À appeler dans le lifespan FastAPI (on_startup).
    """
    if scheduler.running:
        logger.info("✅ Scheduler déjà en cours d'exécution")
        return

    # Job : Rotation des clés EdDSA chaque nuit à 2h UTC
    scheduler.add_job(
        func=_rotate_keys_job,
        trigger=CronTrigger(hour=2, minute=0, timezone=timezone.utc),
        id="rotate_eddsa_keys",
        name="Rotation des clés EdDSA",
        replace_existing=True,
        misfire_grace_time=60,  # Tolérance 1min si le job ne peut pas démarrer à l'heure prévue
    )

    # Job : Nettoyage des sessions orphelines chaque nuit à 3h UTC
    scheduler.add_job(
        func=_cleanup_orphaned_sessions_job,
        trigger=CronTrigger(hour=3, minute=0, timezone=timezone.utc),
        id="cleanup_orphaned_sessions",
        name="Nettoyage des sessions orphelines",
        replace_existing=True,
        misfire_grace_time=60,
    )

    scheduler.start()
    logger.info("🚀 Scheduler APScheduler démarré")
    logger.info("📅 Job programmé : Rotation EdDSA chaque nuit à 2h UTC")
    logger.info("📅 Job programmé : Nettoyage sessions à 3h UTC")


def stop_scheduler() -> None:
    """
    Arrête le scheduler proprement.
    
    À appeler dans le lifespan FastAPI (on_shutdown).
    """
    if not scheduler.running:
        logger.info("ℹ️  Scheduler n'est pas en cours d'exécution")
        return

    scheduler.shutdown(wait=True)
    logger.info("🛑 Scheduler APScheduler arrêté")


def _rotate_keys_job() -> None:
    """
    Job interne : rotation des clés EdDSA.

    Appelé par APScheduler à 2h UTC chaque nuit.
    """
    try:
        logger.info("🔑 Démarrage du job de rotation des clés...")
        from app.security.auth.key_manager import check_and_rotate_keys
        check_and_rotate_keys()
        logger.info("✅ Job de rotation complété")
    except Exception as e:
        logger.error(f"❌ Erreur lors du job de rotation : {e}", exc_info=True)


def _cleanup_orphaned_sessions_job() -> None:
    """
    Job interne : nettoyage des sessions orphelines.

    Supprime les sessions qui :
    - Ont été révoquées (revoked_at IS NOT NULL)
    - N'ont jamais été utilisées (last_used_at IS NULL)
    - Ont expiré depuis plus de 24 heures

    Cela nettoie les sessions dupliquées créées en cas d'appel double
    de l'endpoint /auth/login ou /auth/refresh.

    Appelé par APScheduler à 3h UTC chaque nuit (après rotation des clés à 2h).
    """
    try:
        logger.info("🧹 Démarrage du nettoyage des sessions orphelines...")
        from datetime import datetime, timedelta, timezone as tz
        from app.database import SessionLocal
        from app.models import AuthSession

        db = SessionLocal()
        try:
            cutoff_time = datetime.now(tz.utc) - timedelta(hours=24)

            # Compter les sessions avant suppression (pour log)
            count_before = db.query(AuthSession).filter(
                AuthSession.revoked_at.isnot(None),
                AuthSession.last_used_at.is_(None),
                AuthSession.expires_at < cutoff_time,
            ).count()

            # Supprimer les sessions orphelines
            deleted = db.query(AuthSession).filter(
                AuthSession.revoked_at.isnot(None),
                AuthSession.last_used_at.is_(None),
                AuthSession.expires_at < cutoff_time,
            ).delete()

            db.commit()

            if deleted > 0:
                logger.info(f"✅ Nettoyage complété : {deleted} sessions orphelines supprimées")
            else:
                logger.debug("ℹ️  Aucune session orpheline à nettoyer")

        except Exception as job_error:
            db.rollback()
            logger.error(f"❌ Erreur lors du nettoyage : {job_error}", exc_info=True)
        finally:
            db.close()

    except Exception as e:
        logger.error(f"❌ Erreur lors du job de nettoyage : {e}", exc_info=True)
