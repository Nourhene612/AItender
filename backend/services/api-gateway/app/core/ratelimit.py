# ==============================================================================
# RATELIMIT.PY — Protection contre les attaques brute-force
# ==============================================================================
#
# 🎯 OBJECTIF :
# Limiter le nombre de tentatives de connexion échouées par IP et par email.
#
# 📖 POURQUOI LE RATE LIMITING ?
# ──────────────────────────────
# Sans rate limiting, un attaquant peut essayer des milliers de mots de passe
# par seconde (attaque "brute-force" ou par dictionnaire).
#
# Avec rate limiting :
#   - 5 échecs en 1 minute → blocage temporaire
#   - L'attaquant doit attendre → attaque inefficace
#
# 📋 RÈGLES APPLIQUÉES :
# ─────────────────────
#   • Max 5 tentatives échouées par IP par minute
#   • Max 10 tentatives échouées par email par minute
#     (protège contre les attaques distribuées qui changent d'IP)
#
# 📖 STOCKAGE :
# Les tentatives sont stockées dans la table `login_attempts` (déjà existante).
# Pas de Redis nécessaire — PostgreSQL suffit pour ce volume.
#
# ==============================================================================

import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, Request, status
from sqlalchemy import and_, cast, String
from sqlalchemy.orm import Session

from ..models.login_attempt import LoginAttempt

logger = logging.getLogger(__name__)

# Constantes configurables
MAX_ATTEMPTS_PER_IP = 5       # Max tentatives par IP par fenêtre
MAX_ATTEMPTS_PER_EMAIL = 10   # Max tentatives par email par fenêtre
WINDOW_MINUTES = 1            # Durée de la fenêtre en minutes


def get_client_ip(request: Optional[Request]) -> str:
    """
    Extract real client IP address, validating X-Forwarded-For header.
    
    📖 SECURITY FIX:
    The X-Forwarded-For header is attacker-controlled (can be spoofed).
    Only trust it if the direct connection is from a trusted proxy.
    
    Args:
        request: FastAPI Request object (can be None)
    
    Returns:
        Real client IP address as string, or "unknown" if cannot be determined
        
    Security Logic:
        1. If request is None → return "unknown"
        2. If request.client is None → return "unknown"
        3. Read TRUSTED_PROXIES from environment (comma-separated IPs)
        4. If request.client.host is in TRUSTED_PROXIES:
           → Trust X-Forwarded-For header and return first IP
        5. Otherwise:
           → Return request.client.host directly (direct connection, no proxy)
    """
    if not request or not request.client:
        return "unknown"
    
    # Get trusted proxy IPs from environment
    trusted_proxies_env = os.getenv("TRUSTED_PROXIES", "127.0.0.1,::1")
    trusted_proxies = [ip.strip() for ip in trusted_proxies_env.split(",")]
    
    direct_ip = request.client.host
    
    # Only trust X-Forwarded-For if request came from a trusted proxy
    if direct_ip in trusted_proxies:
        forwarded_for = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        if forwarded_for:
            return forwarded_for
    
    return direct_ip


def check_rate_limit(
    db: Session,
    ip_address: str,
    email: str,
    max_attempts: int = 5,
    window_minutes: int = 1,
) -> None:
    """
    Vérifie si une IP ou un email a dépassé la limite de tentatives.

    📖 POUR UN DÉBUTANT :
    Cette fonction est appelée AU DÉBUT de chaque tentative de login.
    Elle compte les échecs récents et bloque si trop nombreux.

    LOGIQUE :
    ┌─ Compter échecs de cette IP dans la fenêtre de temps
    ├─ Si >= max_attempts → lever HTTP 429
    ├─ Compter échecs de cet email dans la fenêtre de temps
    └─ Si >= max_attempts → lever HTTP 429

    DOUBLE PROTECTION :
    • Par IP    → protège contre un attaquant qui cible plusieurs comptes
    • Par email → protège contre une attaque distribuée (plusieurs IPs)

    Args:
        db           : Session synchrone SQLAlchemy pour interroger login_attempts
        ip_address   : IP du client
        email        : Email du compte ciblé
        max_attempts : Limite par IP et par email (défaut: 5)
        window_minutes : Durée de la fenêtre en minutes (défaut: 1)

    Raises:
        HTTPException 429 : Si une limite est dépassée
                            (avec header Retry-After pour indiquer quand réessayer)
    """
    now = datetime.now(timezone.utc)
    window_start = now - timedelta(minutes=window_minutes)

    # ──────────────────────────────────────────────────────────────────────────
    # VÉRIFICATION 1 : Limite par IP
    # ──────────────────────────────────────────────────────────────────────────
    if ip_address:
        # ✅ CORRECTION : cast(String) pour comparer avec le type INET de PostgreSQL
        # Sans ce cast, la comparaison échoue car ip_address est un str Python
        # et LoginAttempt.ip_address est un type INET PostgreSQL.
        ip_failures = db.query(LoginAttempt).filter(
            and_(
                cast(LoginAttempt.ip_address, String) == ip_address,
                LoginAttempt.created_at >= window_start,
                LoginAttempt.success == False,  # noqa: E712
            )
        ).count()

        if ip_failures >= max_attempts:
            logger.warning(
                "Rate limit dépassé — IP: %s | %d tentatives en %d min",
                ip_address, ip_failures, window_minutes
            )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=(
                    f"Trop de tentatives de connexion depuis votre adresse IP. "
                    f"Réessayez dans {window_minutes} minute(s)."
                ),
                # Header standard HTTP pour indiquer quand réessayer
                headers={"Retry-After": str(window_minutes * 60)},
            )

    # ──────────────────────────────────────────────────────────────────────────
    # VÉRIFICATION 2 : Limite par email
    # ──────────────────────────────────────────────────────────────────────────
    # Protection contre les attaques distribuées :
    # un attaquant peut utiliser plusieurs IPs pour contourner la limite par IP.
    # La limite par email bloque cela.
    email_failures = db.query(LoginAttempt).filter(
        and_(
            LoginAttempt.email == email.lower(),  # Normaliser l'email
            LoginAttempt.created_at >= window_start,
            LoginAttempt.success == False,  # noqa: E712
        )
    ).count()

    if email_failures >= max_attempts:
        logger.warning(
            "Rate limit dépassé — email: %s | %d tentatives en %d min",
            email, email_failures, window_minutes
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"Trop de tentatives de connexion sur ce compte. "
                f"Réessayez dans {window_minutes} minute(s)."
            ),
            headers={"Retry-After": str(window_minutes * 60)},
        )


def record_login_attempt(
    db: Session,
    email: str,
    success: bool,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    failure_reason: Optional[str] = None,
    user_id=None,
) -> LoginAttempt:
    """
    Enregistre une tentative de connexion dans la base de données.

    📖 POUR UN DÉBUTANT :
    Cette fonction est appelée APRÈS chaque tentative de login (réussie ou non).
    Elle alimente la table login_attempts qui est utilisée par check_rate_limit().

    Elle sert aussi d'audit trail :
    "L'IP 192.168.1.1 a essayé de se connecter avec admin@test.com à 14h32 et a échoué."

    Args:
        db             : Session SQLAlchemy
        email          : Email utilisé pour la tentative
        success        : True si connexion réussie, False si échec
        ip_address     : IP du client
        user_agent     : Navigateur/client (ex: "Mozilla/5.0...")
        failure_reason : Raison de l'échec (ex: "bad_password", "user_not_found")
        user_id        : UUID de l'utilisateur si trouvé (None si introuvable)

    Returns:
        L'objet LoginAttempt créé et sauvegardé en DB
    """
    attempt = LoginAttempt(
        email=email.lower(),  # Normaliser l'email
        success=success,
        ip_address=ip_address,
        user_agent=user_agent,
        failure_reason=failure_reason if not success else None,
        user_id=user_id,
    )

    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    # Logger pour le monitoring
    if success:
        logger.info("Login réussi — email: %s | ip: %s", email, ip_address)
    else:
        logger.warning(
            "Échec login — email: %s | ip: %s | raison: %s",
            email, ip_address, failure_reason
        )

    return attempt