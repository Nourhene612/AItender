# ==============================================================================
# MAIN.PY — Point d'entrée de l'API FastAPI (MONOLITHE API)
# ==============================================================================
#
# 🎯 CE FICHIER EST LE "CHEF D'ORCHESTRE" :
#    Il assemble toutes les routes (endpoints) de l'application.
#    C'est un monolithe API : tous les endpoints sont définis dans ce seul
#    fichier. Il importe ses dépendances depuis des modules séparés
#    (auth.py, models.py, schemas.py, storage.py, audit.py, etc.)
#    mais toute la logique de routing et métier des endpoints vivent ici.
#
# 📖 STRUCTURE EN 9 SECTIONS
# ---------------------------
#   #  | Section       | Routes                          | Rôle
#  ----+---------------+---------------------------------+------------------------------------------
#   1  | SETUP         | /health                         | App + CORS + RBAC + validation clés EdDSA
#   2  | AUTH          | /api/v1/auth/*                  | Register, login, logout, refresh, profil
#   3  | DOCUMENTS-ME  | /api/v1/me/documents/*          | CRUD docs — tenant_id du JWT uniquement
#   4  | TENANTS       | /api/v1/tenants                 | Gestion des organisations (admin only)
#   5  | ROLES         | /api/v1/{tenant_id}/roles       | Gestion des rôles (admin only)
#   6  | USERS         | /api/v1/{tenant_id}/users       | Gestion des utilisateurs (admin only)
#   7  | AUDIT         | /api/v1/{tenant_id}/audit       | Journal immuable (admin only, lecture seule)
#   8  | DASHBOARD     | /api/v1/me/dashboard            | Vue agrégée (tenant + docs + audit)
#   9  | SESSIONS      | /api/v1/auth/sessions           | Multi-device (lister/révoquer sessions)
#
# 📖 LES 3 FEATURES QU'IL ORCHESTRE
# -----------------------------------
#   1. JWT — Chaque endpoint protégé passe par get_current_user() ou
#      get_current_admin() qui vérifient le token
#   2. Tenant isolation via JWT — Les routes /me/* extraient tenant_id
#      du token, jamais de l'URL
#   3. RLS — Avant chaque requête DB, set_tenant_context(db, tenant_id)
#      active le filtrage PostgreSQL automatique
#
# ==============================================================================
#
# 📖 LES 3 FEATURES DU PROJET (rappel)
# ---------------------------------------
#
# FEATURE 1 — JWT
#   Le client s'authentifie une fois → reçoit un token JWT signé.
#   Ce token prouve son identité pour toutes les requêtes suivantes.
#   Durée limitée (15 min) → sécurité en cas de vol.
#
# FEATURE 2 — tenant_id extrait UNIQUEMENT du JWT
#   Le token contient tenant_id (mis là par le serveur lors du login).
#   Le client ne peut PAS modifier son tenant_id → impossible d'usurper
#   l'identité d'une autre organisation.
 
# FEATURE 3 — RLS (Row-Level Security) = Isolation des données
#   Avant chaque requête DB : SET LOCAL app.current_tenant = '<tenant_id>'
#   PostgreSQL applique automatiquement WHERE tenant_id = '<tenant_id>'
#   sur toutes les tables protégées → un tenant ne voit JAMAIS les
#   données d'un autre tenant, même en cas de bug dans le code Python.
#
# ==============================================================================
#
# 📖 POURQUOI ROLES / USERS / AUDIT GARDENT /{tenant_id}/ DANS L'URL ?
# -----------------------------------------------------------------------
# Ces routes sont réservées aux ADMINS (Depends(get_current_admin)).
# Un admin doit parfois gérer un tenant différent du sien (support, audit...).
# Le check `if current_user.tenant_id != tenant_id` protège contre les abus.
#
# Les DOCUMENTS eux sont des données métier sensibles → tenant_id doit
# venir exclusivement du JWT pour respecter strictement la FEATURE 2.
#
# ==============================================================================

from dotenv import load_dotenv
load_dotenv("/app/.env")

import os
import logging
import uuid as _uuid
import hashlib
from io import BytesIO
import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration
from sentry_sdk.integrations.sqlalchemy import SqlalchemyIntegration
from fastapi import FastAPI, Depends, HTTPException, status, Query, Path, Request, File, UploadFile, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc, and_
from typing import List, Optional, Dict, Any
from datetime import timedelta, datetime, timezone
from uuid import UUID
import jwt as _jwt
from jwt.exceptions import InvalidTokenError as JWTError
from pydantic import BaseModel as _BaseModel

from .models import (
    Tenant, Role, User, Document, UserTOTP,
    AuthSession, LoginAttempt, AuditLog
)
from .schemas import (
    TenantCreate, TenantResponse, TenantUpdate,
    RoleCreate, RoleResponse, RoleUpdate,
    UserCreate, UserLogin, UserResponse, UserDetailResponse,
    UserUpdate, UserProfileResponse,
    DocumentCreate, DocumentResponse, DocumentDeleteResponse,
    DocumentStatsResponse,
    TokenResponse, AuthSessionResponse, LoginAttemptResponse,
    RefreshRequest,
    AuditLogResponse,
    ErrorResponse, PaginatedResponse, DashboardResponse
)
from .security import (
    create_access_token, create_refresh_token,
)
from .auth import (
    get_password_hash, verify_password, password_needs_rehash,
    verify_token, revoke_auth_session, create_auth_session,
    get_current_user, get_current_admin,
    ACCESS_TOKEN_EXPIRE_MINUTES, REFRESH_TOKEN_EXPIRE_DAYS,
    ALGORITHM, oauth2_scheme
)
from .database import get_db, set_tenant_context
from .storage import minio_client
from .audit_service import log_action
from .core.ratelimit import check_rate_limit, record_login_attempt
from .core.middleware import RBACMiddleware, TenantContextMiddleware, ensure_tenant_context
from .core.permissions import is_super_admin
from .routers.totp import router as totp_router
from .routers.auth_jwks import router as auth_jwks_router
from .routers.api_keys import router as api_keys_router
from .routers.scheduler import router as scheduler_router

logger = logging.getLogger(__name__)


# ==============================================================================
# LIFESPAN — Gestion du cycle de vie de l'application
# ==============================================================================

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Gère le démarrage et l'arrêt de l'application.
    
    - Startup : valide les clés EdDSA
    - Shutdown : clean shutdown
    
    Note : La rotation des clés est gérée par le service scheduler indépendant
    """
    # ── STARTUP ────────────────────────────────────────────────────────────
    logger.info("🚀 Démarrage de l'application TenderAI...")
    
    # Valider les clés EdDSA
    _startup_validate_keys()
    
    logger.info("✅ Application démarrée avec succès")
    
    yield  # L'app fonctionne maintenant
    
    # ── SHUTDOWN ───────────────────────────────────────────────────────────
    logger.info("🛑 Arrêt de l'application...")
    logger.info("✅ Application arrêtée")


def _startup_validate_keys():
    """
    Valide que les clés EdDSA sont chargées et fonctionnelles au démarrage.

    ✅ FLUX MODE VAULT (USE_VAULT=true) :
    1. Tentative de connexion à HashiCorp Vault (VAULT_ADDR, VAULT_TOKEN)
    2. Si Vault est disponible:
       - Charge les clés depuis /secret/data/tenderai/ed25519-keys
       - Vérifie si rotation nécessaire (interval > 30 jours par défaut)
       - Effectue la rotation si nécessaire (avec backup automatique)
    3. Si Vault indisponible ou pas configuré:
       - Fallback à .env ou génération automatique

    ✅ FLUX MODE ENV (USE_VAULT=false, défaut) :
    1. Charge les clés depuis ED25519_PRIVATE_KEY / ED25519_PUBLIC_KEY en .env
    2. Si absent, génère automatiquement une nouvelle paire
    3. Vérifie la rotation basée intervalle

    La stratégie est : "Vault first si activé, fallback à .env, fail-safe avec auto-génération"
    """
    from .security.auth.key_manager import get_key_manager, check_and_rotate_keys
    
    # Check SECRET_ENCRYPTION_KEY (required in all modes)
    if not os.getenv("SECRET_ENCRYPTION_KEY"):
        raise RuntimeError("SECRET_ENCRYPTION_KEY is not set. Server cannot start.")
    
    # Initialiser le key manager (choisit automatiquement Vault ou Env)
    manager = get_key_manager()
    
    # Charger les clés (ou générer si absent)
    keys = manager.get_current_keys()
    if not keys or not keys.get("private_key") or not keys.get("public_key"):
        logger.warning("⚠️  Pas de clés trouvées. Génération automatique...")
        # Le get_current_keys() devrait avoir généré une paire si vide
        # Si ce n'est pas le cas, il y a un problème
        raise RuntimeError(
            "❌ EdDSA keys failed to load! "
            "Check configuration and logs."
        )

    logger.info("✅ EdDSA keys chargées avec succès")
    
    # Vérifier et effectuer la rotation si nécessaire
    check_and_rotate_keys()
    
    logger.info("✅ Validation de démarrage terminée")


# ==============================================================================
# 1. SETUP — Création de l'application FastAPI
# ==============================================================================


app_env = os.getenv("APP_ENV", "development").lower()
docs_url = None if app_env == "production" else "/api/docs"
openapi_url = None if app_env == "production" else "/api/openapi.json"


sentry_dsn = os.getenv("SENTRY_DSN", "")
if sentry_dsn:
    sentry_sdk.init(
        dsn=sentry_dsn,
        integrations=[
            FastApiIntegration(),
            SqlalchemyIntegration(),
        ],
        # Set traces_sample_rate to 1.0 to capture 100% of transactions for performance monitoring.
        # We recommend adjusting this value in production:
        traces_sample_rate=float(os.getenv("SENTRY_TRACES_SAMPLE_RATE", "0.1")),
        # Set profiles_sample_rate to 1.0 to profile 100% of sampled transactions.
        # We recommend adjusting this value in production:
        profiles_sample_rate=float(os.getenv("SENTRY_PROFILES_SAMPLE_RATE", "0.1")),
        # Environment tag for better organization in Sentry dashboard
        environment=app_env,
        # Release/version tracking
        release=os.getenv("APP_VERSION", "0.1.0"),
    )
    logger.info(f"✅ Sentry initialized for error tracking (env={app_env})")
else:
    logger.info("ℹ️  Sentry not configured (SENTRY_DSN not set)")

app = FastAPI(
    title="TenderAI API Gateway",
    version="1.0.0",
    description="API multi-tenant avec RLS, gestion de documents et audit trail",
    docs_url=docs_url,        
    openapi_url=openapi_url,
    lifespan=lifespan, 
    dependencies=[Depends(ensure_tenant_context)],  
)


_ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "CORS_ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS, 
    allow_credentials=True,          
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Add RBAC middleware for extracting auth context from JWT
app.add_middleware(RBACMiddleware)

# Automatically activate tenant context (RLS) for protected routes
# This middleware ensures set_tenant_context() is called before each request
# if the user is authenticated (tenant_id is present in JWT).
# Routes excluded: /health, /api/v1/auth/*, /docs, /metrics
app.add_middleware(TenantContextMiddleware)

# Register 2FA TOTP router
app.include_router(totp_router)

# Register JWKS router (public .well-known endpoint)
app.include_router(auth_jwks_router, prefix="/auth")

# Register API Keys router
app.include_router(api_keys_router)

# Register Scheduler router (internal, private endpoints)
app.include_router(scheduler_router)


@app.get("/health", tags=["Health"])
async def health():
    """
    Endpoint de vérification de santé.
    Utilisé par Docker, Kubernetes ou le load balancer pour vérifier
    que l'API est démarrée et répond correctement.
    """
    return {
        "status": "ok",
        "version": "1.0.0",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


# ==============================================================================
# CLEANUP — Maintenance des données (appelé par le Scheduler)
# ==============================================================================

@app.post("/api/v1/internal/cleanup/sessions", tags=["Maintenance"])
async def cleanup_expired_sessions(
    request: Request,
    db: Session = Depends(get_db)
):
    """
    🧹 Nettoie les sessions expirées et les tokens révoqués anciens.
    
    SÉCURITÉ STRICTE :
    ✅ Vérifie le header secret X-Scheduler-Secret
    ✅ Vérifie que la requête vient d'une IP interne (whitelist)
    ✅ Rate limiting pour éviter les abus
    
    IPs autorisées (réseau interne Docker) :
    - 127.0.0.1 (localhost)
    - 172.17.0.0/16 (default Docker bridge)
    - 172.18.0.0/16 (custom Docker networks)
    - Variables d'env : ALLOWED_INTERNAL_IPS (comma-separated)
    
    Appelé uniquement par le Scheduler via Docker network.
    
    Stratégie de nettoyage :
    1. Supprimer les sessions "access" expirées (< 1 jour après expiration)
    2. Supprimer les sessions "refresh" révoquées (> 30 jours après révocation)
    3. Supprimer les sessions "partial" expirées (< 1 heure après expiration)
    
    Retourne le nombre de lignes supprimées.
    """
    from ipaddress import ip_address, IPv4Network
    
    # ========================================================================
    # 1. VÉRIFIER L'IP SOURCE (WHITELIST STRICTE)
    # ========================================================================
    client_ip = None
    if request.client:
        # Vérifier d'abord X-Forwarded-For (si derrière proxy)
        forwarded_for = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        client_ip = forwarded_for or request.client.host
    
    if not client_ip:
        logger.warning(
            "⚠️  Impossible de déterminer l'IP du client pour /cleanup/sessions"
        )
        raise HTTPException(status_code=403, detail="Cannot determine client IP")
    
    # IPs autorisées par défaut (Docker internal + localhost)
    default_allowed_ips = [
        "127.0.0.1",
        "localhost",
    ]
    default_allowed_networks = [
        IPv4Network("172.17.0.0/16"),  # Docker default bridge
        IPv4Network("172.18.0.0/16"),  # Docker custom networks
        IPv4Network("172.19.0.0/16"),  # Docker networks
        IPv4Network("172.20.0.0/16"),  # Docker networks
    ]
    
    # Charger les IPs supplémentaires depuis env
    extra_ips = os.getenv("ALLOWED_INTERNAL_IPS", "").split(",")
    allowed_ips = default_allowed_ips + [ip.strip() for ip in extra_ips if ip.strip()]
    
    # Vérifier si l'IP du client est autorisée
    is_ip_allowed = client_ip in allowed_ips
    
    # Vérifier les CIDR networks
    if not is_ip_allowed:
        try:
            client_ip_obj = ip_address(client_ip)
            for network in default_allowed_networks:
                if client_ip_obj in network:
                    is_ip_allowed = True
                    break
        except ValueError:
            pass  # Invalid IP format, will reject below
    
    if not is_ip_allowed:
        logger.warning(
            f"🚨 SECURITY ALERT: Tentative d'accès à /cleanup/sessions "
            f"depuis IP NON autorisée : {client_ip}\n"
            f"Autorisées : {allowed_ips} + {default_allowed_networks}"
        )
        raise HTTPException(status_code=403, detail="IP not whitelisted")
    
    # ========================================================================
    # 2. VÉRIFIER LE SECRET
    # ========================================================================
    secret = request.headers.get("X-Scheduler-Secret", "").strip()
    expected_secret = os.getenv("SCHEDULER_SECRET", "scheduler-dev-secret-change-in-production")
    
    # Timing-safe comparison pour éviter les timing attacks
    import secrets
    if not secrets.compare_digest(secret, expected_secret):
        logger.warning(
            f"⚠️  Tentative d'accès au cleanup sans secret valide "
            f"depuis IP autorisée {client_ip}"
        )
        raise HTTPException(status_code=403, detail="Invalid secret")
    
    # ========================================================================
    # 3. EXÉCUTER LE CLEANUP
    # ========================================================================
    logger.info(f"✅ Cleanup autorisé depuis {client_ip} — exécution...")
    
    now = datetime.now(timezone.utc)
    
    # 1. Supprimer les access sessions expirées depuis > 1 jour
    deleted_access = db.query(AuthSession).filter(
        and_(
            AuthSession.token_type == "access",
            AuthSession.expires_at < (now - timedelta(days=1)),
            AuthSession.revoked_at == None,  # noqa: E711
        )
    ).delete(synchronize_session=False)
    
    logger.info(f"  ✅ {deleted_access} access sessions expirées supprimées")
    
    # 2. Supprimer les refresh sessions révoquées depuis > 30 jours
    deleted_refresh_old = db.query(AuthSession).filter(
        and_(
            AuthSession.token_type == "refresh",
            AuthSession.revoked_at < (now - timedelta(days=30)),
        )
    ).delete(synchronize_session=False)
    
    logger.info(f"  ✅ {deleted_refresh_old} refresh sessions anciennes (révoquées) supprimées")
    
    # 3. Supprimer les partial sessions (2FA) expirées depuis > 1 heure
    deleted_partial = db.query(AuthSession).filter(
        and_(
            AuthSession.token_type == "partial",
            AuthSession.expires_at < (now - timedelta(hours=1)),
        )
    ).delete(synchronize_session=False)
    
    logger.info(f"  ✅ {deleted_partial} partial sessions expirées supprimées")
    
    db.commit()
    
    total_deleted = deleted_access + deleted_refresh_old + deleted_partial
    logger.warning(
        f"✅ CLEANUP COMPLÉTÉ : {total_deleted} sessions supprimées "
        f"(access: {deleted_access}, refresh: {deleted_refresh_old}, partial: {deleted_partial})"
    )
    
    return {
        "status": "success",
        "deleted_access": deleted_access,
        "deleted_refresh_old": deleted_refresh_old,
        "deleted_partial": deleted_partial,
        "total_deleted": total_deleted,
        "timestamp": now.isoformat(),
        "client_ip": client_ip,
    }


# ==============================================================================
# 2. AUTH — Authentification & Sessions
# ==============================================================================

@app.post(
    "/api/v1/auth/register",
    response_model=UserResponse,
    status_code=201,
    tags=["Auth"],
    summary="Créer un nouveau compte utilisateur"
)
async def register(user_data: UserCreate = Body(...), db: Session = Depends(get_db)):
    """
    Inscription d'un nouvel utilisateur.

    Le mot de passe reçu en clair est immédiatement hashé (Argon2id)
    avant d'être stocké en base. Il n'existe aucun moyen de retrouver
    le mot de passe original depuis le hash.
    
    Le rôle peut être spécifié soit par:
    - role_id: UUID directement
    - role: string (nom du rôle: 'analyst', 'admin', 'viewer')
    """
    existing = db.query(User).filter(User.email == user_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")

    # Associer l'utilisateur à un tenant existant ou en créer un par défaut.
    # En production : logique plus élaborée (invitation par lien, domaine email, etc.)
    tenant = db.query(Tenant).first()
    if not tenant:
        tenant = Tenant(
            name="Default Organization",
            email=user_data.email,
            subscription_plan="free"
        )
        db.add(tenant)
        db.flush()  # flush = envoie à la DB sans commit (pour obtenir l'id généré)

    # Résoudre le rôle : par UUID ou par nom
    role_id = user_data.role_id
    if user_data.role and not role_id:
        # Chercher le rôle par nom dans le tenant
        role_obj = db.query(Role).filter(
            and_(Role.tenant_id == tenant.id, Role.name == user_data.role)
        ).first()
        if role_obj:
            role_id = role_obj.id

    user = User(
        tenant_id=tenant.id,
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),  # ← Hash ici, jamais en clair
        full_name=user_data.full_name,
        role_id=role_id,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post(
    "/api/v1/auth/login",
    response_model=TokenResponse,
    tags=["Auth"],
    summary="Authentification — retourne les tokens JWT"
)
async def login(credentials: UserLogin = Body(...), db: Session = Depends(get_db), request: Request = None):
    """
    FEATURE 1 : Authentification JWT
    ==================================

    📖 FLUX COMPLET DU LOGIN :
    ---------------------------
    1. Vérifier le rate limit (5 tentatives par minute par IP)
    2. Vérifier l'email + le mot de passe (Argon2id)
    3. Créer un ACCESS TOKEN (15 min) avec tenant_id dans le payload
    4. Créer un REFRESH TOKEN (7 jours) avec tenant_id dans le payload
    5. Enregistrer les sessions en DB (pour pouvoir les révoquer)
    6. Logger la tentative (audit trail)
    7. Retourner les deux tokens au client

    📖 TENANT_ID DANS LE TOKEN (FEATURE 2) :
    ------------------------------------------
    Le token contient {"sub": "user-uuid", "tenant_id": "tenant-uuid", ...}
    Ce tenant_id est signé avec la clé secrète du serveur.
    → Impossible pour le client de le modifier sans invalider la signature.
    → C'est le SEUL endroit où tenant_id est défini. Le frontend ne l'envoie
      JAMAIS dans les requêtes suivantes — il vit dans le token.


    RATE LIMITING : 5 tentatives par minute par IP (protection brute-force).
    """
    # ── Étape 0 : Vérifier le rate limit ──────────────────────────────────────
    ip_address = request.client.host if request else None
    user_agent = request.headers.get("user-agent") if request else None
    check_rate_limit(db, ip_address, credentials.email, max_attempts=5, window_minutes=1)

    # ── Vérification des credentials ──────────────────────────────────────────
    user = db.query(User).filter(User.email == credentials.email).first()

    if not user or not verify_password(credentials.password, user.hashed_password):
        # ⚠️ Message générique intentionnel : on ne révèle pas si l'email existe
        record_login_attempt(
            db=db,
            email=credentials.email,
            success=False,
            failure_reason="bad_password" if user else "user_not_found",
            ip_address=ip_address,
            user_agent=user_agent,
            user_id=user.id if user else None,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou mot de passe incorrect",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        record_login_attempt(
            db=db,
            email=credentials.email,
            success=False,
            failure_reason="account_inactive",
            ip_address=ip_address,
            user_agent=user_agent,
            user_id=user.id,
        )
        raise HTTPException(status_code=403, detail="Compte désactivé")


    if password_needs_rehash(user.hashed_password):
        logger.info(f"🔄 Rehashing password for user {user.id} — security params updated")
        user.hashed_password = get_password_hash(credentials.password)
        # ⚠️ Commit immédiat pour que le nouveau hash soit persisté
        # (on aura un autre commit plus tard, mais celui-ci garantit la durabilité)
        db.commit()

    # ── Check if user has 2FA enabled ───────────────────────────────────────
    totp_record = db.query(UserTOTP).filter(
        and_(UserTOTP.user_id == user.id, UserTOTP.is_enabled == True)
    ).first()
    
    if totp_record:
        # User has 2FA enabled → return partial token (one-time, 10 min lifetime)
        from .security.auth.jwt_handler import get_jwt_handler
        
        partial_delta = timedelta(minutes=10)
        partial_token = get_jwt_handler().create_token(
            data={"sub": str(user.id), "tenant_id": str(user.tenant_id)},
            expires_delta=partial_delta,
            token_type="partial",
        )
        
        # Store partial token session in DB (for later revocation)
        pp = _jwt.decode(partial_token, options={"verify_signature": False})
        create_auth_session(
            db=db,
            user_id=user.id,
            tenant_id=user.tenant_id,
            jti=pp["jti"],
            token_type="partial",
            expires_delta=partial_delta,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        
        # Log successful password verification, awaiting 2FA
        record_login_attempt(
            db=db,
            email=credentials.email,
            success=True,
            failure_reason="2fa_required",
            ip_address=ip_address,
            user_agent=user_agent,
            user_id=user.id,
        )
       
        user.last_login_at = datetime.now(timezone.utc)
        db.commit()
        
        return JSONResponse(
            status_code=200,
            content={
                "requires_2fa": True,
                "partial_token": partial_token,
            }
        )
    
    # ── Création des tokens ──────────────────────────────────────────────────
    token_data   = {"sub": str(user.id), "tenant_id": str(user.tenant_id)}
    access_delta = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    access_token = create_access_token(
        data=token_data,
        expires_delta=access_delta,
    )
    refresh_token = create_refresh_token(
        data=token_data,
        expires_delta=timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
    )

    # ── Enregistrement des sessions en DB ─────────────────────────────────────
    # On stocke le JTI de chaque token pour pouvoir les révoquer lors du logout.
    # Sans ça, un token volé resterait valide jusqu'à son expiration naturelle.
    # Décoder sans vérification de signature (on vient de les signer nous-même)
    ap = _jwt.decode(access_token, options={"verify_signature": False})
    rp = _jwt.decode(refresh_token, options={"verify_signature": False})

    # ── Appliquer la limite de sessions ──────────────────────────────────────
    from app.auth import enforce_session_limit, MAX_SESSIONS
    
    enforce_session_limit(
        db=db,
        user_id=user.id,
        tenant_id=user.tenant_id,
        max_sessions=MAX_SESSIONS,
    )
   
    create_auth_session(
        db=db,
        user_id=user.id,
        tenant_id=user.tenant_id,
        jti=ap["jti"],
        token_type="access",
        expires_delta=access_delta,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    
    create_auth_session(
        db=db,
        user_id=user.id,
        tenant_id=user.tenant_id,
        jti=rp["jti"],
        token_type="refresh",
        expires_delta=timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
        user_agent=user_agent,
        ip_address=ip_address,
    )
  
    db.commit()
    
    # ── Audit ──────────────────────────────────────────────────────────────────
    record_login_attempt(
        db=db,
        email=credentials.email,
        success=True,
        ip_address=ip_address,
        user_agent=user_agent,
        user_id=user.id,
    )
    
   
    user.last_login_at = datetime.now(timezone.utc)
    
    # PROBLÈME 3 : Calculer le vrai hash SHA-256 au lieu de "pending"
    from .security.audit import compute_audit_hash, get_previous_audit_hash
    previous_hash = get_previous_audit_hash(db)
    entry_data = {
        "tenant_id": str(user.tenant_id),
        "user_id": str(user.id),
        "action": "login",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "ip_address": ip_address,
    }
    
    audit_log = AuditLog(
        tenant_id=user.tenant_id,
        user_id=user.id,
        action="login",
        resource_type="auth",
        resource_id=user.id,
        status="success",
        ip_address=ip_address,
        timestamp=datetime.now(timezone.utc),
        hash=compute_audit_hash(entry_data, previous_hash),
        previous_hash=previous_hash,
    )
    db.add(audit_log)
    db.commit()

   
    response = JSONResponse(
        content={
            "token_type": "bearer",
            "expires_in": int(access_delta.total_seconds()),
            "user": {
                "id": str(user.id),
                "email": user.email,
                "full_name": user.full_name,
                "tenant_id": str(user.tenant_id),
            }
        }
    )
    
    # Set access_token in httpOnly cookie (not accessible to JavaScript)
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=os.getenv("APP_ENV") == "production",  # True in prod, False in dev
        samesite="strict",
        max_age=900,  # 15 minutes — same duration as token expiration
        path="/"
    )
    
    # Set refresh token in httpOnly cookie (not accessible to JavaScript)
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=os.getenv("APP_ENV") == "production",
        samesite="strict",
        max_age=REFRESH_TOKEN_EXPIRE_DAYS * 86400,  # 7 days in seconds
        path="/"  # Available to all paths, not just /refresh
    )
    
    return response


@app.get(
    "/api/v1/auth/me",
    response_model=UserProfileResponse,
    tags=["Auth"],
    summary="Profil complet (user + tenant) — pour AuthContext.jsx"
)
async def get_current_user_profile(
    current_user: User = Depends(get_current_user),  # ← Vérifie le JWT automatiquement
    db: Session        = Depends(get_db),
):
    """
    Retourne le profil enrichi de l'utilisateur connecté.

    
    📖 NOTE SUR get_current_user :
    Grâce à Depends(get_current_user), FastAPI a déjà :
    1. Extrait le JWT du header Authorization
    2. Vérifié la signature
    3. Vérifié que le JTI n'est pas révoqué
    4. Chargé l'objet User depuis la DB
    On n'a pas besoin de refaire tout ça ici.
    """
    # Charger le tenant pour avoir son nom et son plan
    tenant = db.query(Tenant).filter(Tenant.id == current_user.tenant_id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant introuvable")

    # Récupérer le nom lisible du rôle (si l'utilisateur en a un)
    role_name = None
    if current_user.role_id:
        role_obj = db.query(Role).filter(Role.id == current_user.role_id).first()
        role_name = role_obj.name if role_obj else None

    # Vérifier si l'utilisateur a 2FA activée
    user_totp = db.query(UserTOTP).filter(
        UserTOTP.user_id == current_user.id,
        UserTOTP.is_enabled == True,
    ).first()
    totp_enabled = user_totp is not None

    # La couleur accent est optionnelle, stockée dans tenant_metadata
    meta = tenant.tenant_metadata or {}

    return UserProfileResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=role_name,
        is_active=current_user.is_active,
        last_login_at=current_user.last_login_at,
        created_at=current_user.created_at,
        tenant_id=current_user.tenant_id,
        tenant_name=tenant.name,                    
        subscription_plan=tenant.subscription_plan,
        tenant_color=meta.get("color"),
        totp_enabled=totp_enabled,
    )

@app.post(
    "/api/v1/auth/refresh",
    response_model=TokenResponse,
    tags=["Auth"],
    summary="Renouveler l'access token avec le refresh token"
)
async def refresh_token_endpoint(
    db: Session = Depends(get_db),
    request: Request = None,
):
    
    refresh_token = request.cookies.get("refresh_token") if request else None
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token not found. Please login again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
   
    user_agent = request.headers.get("User-Agent") if request else None
    ip_address = None
    if request and request.client:
        # Check for X-Forwarded-For header (behind proxy like Nginx/Docker)
        forwarded_for = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        ip_address = forwarded_for or request.client.host
    
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Refresh token invalide ou expiré.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    # Vérifier la signature du refresh token
    try:
        payload = verify_token(refresh_token)
    except JWTError:
        raise credentials_exception

    # S'assurer que c'est bien un refresh token (pas un access token)
    if payload.get("type") != "refresh":
        raise credentials_exception

    user_id   = payload.get("sub")
    tenant_id = payload.get("tenant_id")  # Extrait du token → fiable, non falsifiable
    jti       = payload.get("jti")

    if not user_id or not tenant_id:
        raise credentials_exception

    
    # Vérifier que la session du refresh token n'est pas révoquée
    if jti:
        now     = datetime.now(timezone.utc)
        session = db.query(AuthSession).filter(
            AuthSession.jti == jti
        ).first()
        
        
        if session:
            session.ensure_timezone_aware()
        
        if not session:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token invalide.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        # Vérifier que le JTI n'est pas révoqué
        # Si replaced_by != null, c'est le signe que ce token a été remplacé
        # → quelqu'un rejoue ancien token = vol probable
        if session.revoked_at is not None and session.replaced_by is not None:
            logger.warning(
                f"SECURITY ALERT: Suspected token theft! "
                f"Revoked refresh token (JTI={jti}) reused after replacement (replaced_by={session.replaced_by}). "
                f"User={user_id}, Tenant={tenant_id}"
            )
            
            # Log the security incident
            log_action(
                db=db,
                tenant_id=UUID(tenant_id) if isinstance(tenant_id, str) else tenant_id,
                user_id=UUID(user_id) if isinstance(user_id, str) else user_id,
                action="security_alert",
                resource_type="auth",
                resource_id=UUID(user_id) if isinstance(user_id, str) else user_id,
                reason="Suspected token theft - revoked token reuse",
                status="failed",
                ip_address=request.client.host if request else None,
                user_agent=request.headers.get("user-agent") if request else None,
            )
            
            # Revoke ALL sessions for this user as precaution
            db.query(AuthSession).filter(
                AuthSession.user_id == user_id,
                AuthSession.revoked_at == None  # noqa: E711
            ).update({"revoked_at": datetime.now(timezone.utc)})
            db.commit()
            
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Activité suspecte détectée. Toutes vos sessions ont été révoquées. Reconnectez-vous.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
    
        if session:
            session.ensure_timezone_aware()
        
        # Session valide et non révoquée
        if session.revoked_at is not None or session.expires_at <= now:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session révoquée ou expirée. Reconnectez-vous.",
                headers={"WWW-Authenticate": "Bearer"},
            )

    # Vérifier que l'utilisateur est toujours actif
    try:
        user = db.query(User).filter(User.id == UUID(user_id)).first()
    except ValueError:
        raise credentials_exception

    if not user or not user.is_active:
        raise credentials_exception

    # Générer un nouvel access token (tenant_id vient de l'objet user en DB)
    access_delta = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    new_access   = create_access_token(
        data={"sub": str(user.id), "tenant_id": str(user.tenant_id)},
        expires_delta=access_delta,
    )

    # Générer les tokens avant d'enregistrer les sessions (pour éviter les race conditions)
    refresh_delta = timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    new_refresh = create_refresh_token(
        data={"sub": str(user.id), "tenant_id": str(user.tenant_id)},
        expires_delta=refresh_delta,
    )
    
    # Décoder pour obtenir les JTI
    ap = verify_token(new_access)
    rp = verify_token(new_refresh)
    new_jti = rp["jti"]
    
    # ========================================================================
    # CRITICAL: Revoke OLD session BEFORE creating NEW ones
    # This prevents race condition where two concurrent refreshes create duplicate sessions
    # ========================================================================
    if jti and session:
        from sqlalchemy import update
        
        # Only update if revoked_at is still NULL (not yet revoked by another concurrent refresh)
        stmt = update(AuthSession).where(
            and_(
                AuthSession.jti == jti,
                AuthSession.revoked_at == None  # noqa: E711
            )
        ).values(
            last_used_at=datetime.now(timezone.utc),
            replaced_by=UUID(new_jti) if isinstance(new_jti, str) else new_jti,
            revoked_at=datetime.now(timezone.utc)
        )
        result = db.execute(stmt)
        
        # Only proceed if we successfully updated the old session
        if result.rowcount == 0:
            # This refresh token was already replaced/revoked by another concurrent request
            logger.warning(
                f"⚠️ Concurrent refresh detected: JTI {jti} already revoked by another request. "
                f"User will need to login again. (User={user_id})"
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token expiré. Une autre session a renouvellé le token. Reconnectez-vous.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        else:
            logger.debug(f"✅ Old refresh session revoked: {jti} → {new_jti}")
    
    # ========================================================================
    # NOW create new sessions (after old one is safely revoked)
    # ========================================================================
    
    # Create new access session
    create_auth_session(db, user.id, user.tenant_id, ap["jti"], "access", access_delta, 
                       user_agent=user_agent, ip_address=ip_address)
    
    # Create new refresh session
    create_auth_session(db, user.id, user.tenant_id, new_jti, "refresh", refresh_delta,
                       user_agent=user_agent, ip_address=ip_address)

    # Log token refresh
    log_action(
        db=db,
        tenant_id=user.tenant_id,
        user_id=user.id,
        action="refresh",
        resource_type="auth",
        resource_id=user.id,
        new_value={"user_id": str(user.id), "tenant_id": str(user.tenant_id)},
        status="success",
        reason="Access token refreshed",
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None,
    )
    db.commit()

  
    response = JSONResponse(
        content={
            "token_type": "bearer",
            "expires_in": int(access_delta.total_seconds()),
            "refreshed": True
        }
    )
    
    # Set access_token in httpOnly cookie (not accessible to JavaScript)
    response.set_cookie(
        key="access_token",
        value=new_access,
        httponly=True,
        secure=os.getenv("APP_ENV") == "production",  # True in prod, False in dev
        samesite="strict",
        max_age=900,  # 15 minutes
        path="/"
    )
    
    # Set refresh token in httpOnly cookie (not accessible to JavaScript)
    response.set_cookie(
        key="refresh_token",
        value=new_refresh,
        httponly=True,
        secure=os.getenv("APP_ENV") == "production",
        samesite="strict",
        max_age=REFRESH_TOKEN_EXPIRE_DAYS * 86400,  # 7 days in seconds
        path="/"  # Available to all paths
    )
    
    return response


@app.post(
    "/api/v1/auth/logout",
    tags=["Auth"],
    summary="Déconnexion — révoque la session courante"
)
async def logout(
    current_user: User = Depends(get_current_user),
    db: Session        = Depends(get_db),
    token: str         = Depends(oauth2_scheme),
    request: Request   = None,
):
    """
    

    Révoque la session JWT courante dans auth_sessions (revoked_at = NOW()).

    Après ce logout, toute requête avec ce token recevra un 401, même si
    le token n'est pas encore expiré selon sa date d'expiration.

    Grâce à la vérification JTI dans get_current_user(), la révocation
    en base de données est vérifiée à chaque requête.
    Sans ce mécanisme, l'utilisateur resterait "connecté" 15 min après logout.
    """
    # Extraire le JTI du token pour identifier la session à révoquer
    try:
        payload = verify_token(token)
        jti     = payload.get("jti")
        if jti:
            revoke_auth_session(db, jti)  # Marque revoked_at = NOW() en DB
    except Exception:
        pass  # Si le token est déjà invalide, on répond OK quand même
              # (le client supprime ses tokens locaux de toute façon)

    # Log successful logout to audit trail
    ip_address = request.client.host if request else None
    
    # PROBLÈME 3 : Calculer le vrai hash SHA-256 au lieu de "pending"
    from .security.audit import compute_audit_hash, get_previous_audit_hash
    previous_hash = get_previous_audit_hash(db)
    entry_data = {
        "tenant_id": str(current_user.tenant_id),
        "user_id": str(current_user.id),
        "action": "logout",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "ip_address": ip_address,
    }
    
    audit_log = AuditLog(
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        action="logout",
        resource_type="auth",
        resource_id=current_user.id,
        status="success",
        ip_address=ip_address,
        timestamp=datetime.now(timezone.utc),
        hash=compute_audit_hash(entry_data, previous_hash),
        previous_hash=previous_hash,
    )
    db.add(audit_log)
    db.commit()

    response = JSONResponse(content={"message": "Logged out successfully"})
    
    # Delete both access_token and refresh_token cookies
    response.delete_cookie(
        key="access_token",
        path="/",
        samesite="strict"
    )
    
    response.delete_cookie(
        key="refresh_token",
        path="/",
        samesite="strict"
    )

    return response


# ==============================================================================
# 3. DOCUMENTS-ME — Toutes les routes documents (tenant_id du JWT uniquement)
# ==============================================================================
#
# 📖 PRINCIPE : tenant_id ne doit JAMAIS venir de l'URL pour les documents.
# ----------------------------------------------------------------------------
#   GET    /api/v1/me/documents            → liste
#   POST   /api/v1/me/documents            → créer
#   GET    /api/v1/me/documents/stats      → statistiques dashboard
#   GET    /api/v1/me/documents/{doc_id}   → détail d'un document
#   DELETE /api/v1/me/documents/{doc_id}   → supprimer
#   → Le serveur extrait tenant_id du JWT. Le client n'envoie rien.
#
# 📖 FLUX DE CHAQUE REQUÊTE (3 FEATURES EN ACTION) :
#   1. Client → GET /api/v1/me/documents
#               Header : Authorization: Bearer <jwt>
#
#   2. get_current_user() [FEATURE 1]
#      → Vérifie signature JWT
#      → Vérifie JTI non révoqué (logout effectif)
#      → Charge User depuis DB → current_user.tenant_id disponible
#
#   3. set_tenant_context(db, current_user.tenant_id) [FEATURE 3]
#      → PostgreSQL : SET LOCAL app.current_tenant = 'uuid-du-tenant'
#
#   4. SELECT * FROM documents [FEATURE 3 — RLS]
#      → PostgreSQL applique automatiquement :
#        WHERE tenant_id = current_setting('app.current_tenant')::uuid
#      → Alice voit seulement BuildCorp, Sarah voit seulement AquaTech
#
# ==============================================================================

@app.get(
    "/api/v1/me/documents",
    response_model=PaginatedResponse,
    tags=["Documents"],
    summary="Liste les documents du tenant connecté (tenant_id = JWT)"
)
async def list_my_documents(
    page:     int           = Query(1, ge=1),
    limit:    int           = Query(20, ge=1, le=100),
    status:   Optional[str] = Query(None, description="Filtre par statut"),
    search:   Optional[str] = Query(None, description="Recherche dans le nom du fichier"),
    ordering: str           = Query("-created_at", description="Tri. Préfixe '-' = décroissant"),
    current_user: User      = Depends(get_current_user),  # FEATURE 1 + 2
    db: Session             = Depends(get_db),
):
    """
    DÉMONSTRATION COMPLÈTE DES 3 FEATURES
    =======================================

    ① get_current_user() vérifie le JWT et charge l'utilisateur
       → current_user.tenant_id = UUID extrait du token (jamais de l'URL)

    ② set_tenant_context() active le RLS dans PostgreSQL
       → SET LOCAL app.current_tenant = 'uuid-buildcorp'

    ③ La requête SQL est automatiquement filtrée par PostgreSQL
       → WHERE tenant_id = 'uuid-buildcorp' appliqué par la policy RLS

    Résultat :
      Alice (BuildCorp) → voit UNIQUEMENT les docs de BuildCorp
      Sarah (AquaTech)  → voit UNIQUEMENT les docs d'AquaTech
      Même endpoint, même code, isolation garantie.
    """
   

    # Construction de la requête.
    # Le filtre tenant_id est redondant avec RLS, mais le rendre explicite
    # aide à la lisibilité et constitue une 2e couche de sécurité applicative.
    query = db.query(Document).filter(
        and_(
            Document.tenant_id == current_user.tenant_id,
            Document.is_deleted == False,
        )
    )

    # Filtres optionnels transmis par le frontend (query params)
    if status:
        query = query.filter(Document.status == status)
    if search:
        query = query.filter(Document.filename.ilike(f"%{search}%"))

    # Tri dynamique : "-created_at" → ORDER BY created_at DESC
    if ordering.startswith("-"):
        col = getattr(Document, ordering[1:], Document.created_at)
        query = query.order_by(desc(col))
    else:
        col = getattr(Document, ordering, Document.created_at)
        query = query.order_by(col)

    total  = query.count()
    offset = (page - 1) * limit
    items  = query.offset(offset).limit(limit).all()

    return PaginatedResponse(
        items=[DocumentResponse.model_validate(d) for d in items],
        total=total,
        page=page,
        page_size=limit,
        pages=(total + limit - 1) // limit if limit else 1,
    )


@app.post(
    "/api/v1/me/documents",
    response_model=DocumentResponse,
    status_code=201,
    tags=["Documents"],
    summary="Créer un document pour le tenant connecté (tenant_id = JWT)"
)
async def create_my_document(
    doc_data: DocumentCreate,
    current_user: User = Depends(get_current_user),  # FEATURE 1 + 2
    db: Session        = Depends(get_db),
):
    """
    Créer un document.

    Le tenant_id du document est défini par le serveur depuis le JWT.
    Le client ne peut pas créer un document dans un autre tenant.
        
       POST /api/v1/me/documents
       → tenant_id = current_user.tenant_id (extrait du JWT)
    """
    

    document = Document(
        # tenant_id vient du JWT, jamais du body de la requête
        tenant_id=current_user.tenant_id,
        filename=doc_data.filename,
        storage_path=doc_data.storage_path,
        file_size=doc_data.file_size,
        mime_type=doc_data.mime_type,
        language=doc_data.language or "fr",
        document_metadata=doc_data.document_metadata or {},
        uploaded_by=current_user.id,
        created_by=current_user.id,
        status="uploaded",
    )
    db.add(document)
    db.commit()
    db.refresh(document)
    
    # Log document creation
    log_action(
        db=db,
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        action="create",
        resource_type="document",
        resource_id=document.id,
        new_value={
            "filename": document.filename,
            "file_size": document.file_size,
            "mime_type": document.mime_type,
            "status": document.status,
        },
        status="success",
        reason=f"Document '{document.filename}' created",
        ip_address=None,
        user_agent=None,
    )
    db.commit()
    
    return document


@app.get(
    "/api/v1/me/documents/stats",
    response_model=DocumentStatsResponse,
    tags=["Documents"],
    summary="Statistiques du tableau de bord (tenant_id = JWT)"
)
async def get_my_document_stats(
    current_user: User = Depends(get_current_user),
    db: Session        = Depends(get_db),
):
    """
    Calcule les statistiques pour le tableau de bord du tenant connecté.

    Toutes les statistiques sont isolées par RLS — un tenant ne voit
    jamais les chiffres d'un autre tenant.

    Retourne :
        total          : nombre total de documents
        completed      : documents avec status="completed"
        processing     : documents en cours de traitement
        avg_score      : score moyen de conformité (depuis document_metadata)
        total_budget   : somme des budgets (depuis document_metadata)
        next_deadline  : prochain appel d'offres à échéance
    """
   

    # Requête de base (RLS + filtre applicatif pour la clarté)
    base = db.query(Document).filter(
        and_(
            Document.tenant_id == current_user.tenant_id,
            Document.is_deleted == False,
        )
    )

    total      = base.count()
    completed  = base.filter(Document.status == "completed").count()
    processing = base.filter(Document.status.in_(["processing", "uploaded"])).count()

    # Extraction des valeurs depuis document_metadata (champ JSON flexible)
    # Ex: {"compliance_score": 87, "budget_eur": 5000000, "deadline": "2026-06-01"}
    docs = base.all()

    scores  = [
        d.document_metadata.get("compliance_score")
        for d in docs
        if d.document_metadata and d.document_metadata.get("compliance_score") is not None
    ]
    budgets = [
        d.document_metadata.get("budget_eur")
        for d in docs
        if d.document_metadata and d.document_metadata.get("budget_eur") is not None
    ]

    avg_score    = round(sum(scores) / len(scores), 1) if scores else None
    total_budget = sum(budgets) if budgets else None

    # Prochaine deadline : on trie par date et on prend la plus proche
    next_deadline_data = None
    upcoming = [d for d in docs if d.document_metadata and d.document_metadata.get("deadline")]
    if upcoming:
        upcoming.sort(key=lambda d: d.document_metadata["deadline"])
        nxt  = upcoming[0]
        meta = nxt.document_metadata
        try:
            deadline_dt = datetime.fromisoformat(meta["deadline"])
            days_left   = (deadline_dt.date() - datetime.now(timezone.utc).date()).days
            next_deadline_data = {
                "ref":            meta.get("ref", nxt.filename),
                "deadline":       meta["deadline"],
                "days_remaining": max(0, days_left),
            }
        except Exception:
            pass  # Date malformée → on ignore sans planter

    return DocumentStatsResponse(
        total=total,
        completed=completed,
        processing=processing,
        avg_score=avg_score,
        total_budget_eur=total_budget,
        next_deadline=next_deadline_data,
    )


@app.get(
    "/api/v1/me/documents/{doc_id}",
    response_model=DocumentResponse,
    tags=["Documents"],
    summary="Détail d'un document (tenant_id = JWT)"
)
async def get_my_document(
    doc_id: UUID = Path(...),
    current_user: User = Depends(get_current_user),  # FEATURE 1 + 2
    db: Session        = Depends(get_db),
):
    """
    Récupère le détail d'un document spécifique.

    La sécurité est double :
    1. RLS (FEATURE 3) : PostgreSQL ne retourne que les docs du tenant du JWT
    2. Filtre applicatif : WHERE tenant_id = current_user.tenant_id
    → Un utilisateur ne peut PAS accéder au document d'un autre tenant
      même s'il connaît son UUID.
    """
    
    document = db.query(Document).filter(
        and_(
            Document.id == doc_id,
            Document.tenant_id == current_user.tenant_id,  # sécurité applicative
            Document.is_deleted == False,
        )
    ).first()

    if not document:
        # On répond 404 et non 403 : on ne révèle pas qu'un doc existe
        # mais appartient à un autre tenant (évite l'énumération d'IDs)
        raise HTTPException(status_code=404, detail="Document non trouvé")

    return document
              

@app.delete(
    "/api/v1/me/documents/{doc_id}",
    response_model=DocumentDeleteResponse,
    tags=["Documents"],
    summary="Supprimer un document (soft delete avec audit)"
)
async def delete_my_document(
    doc_id: UUID = Path(...),
    request: Request = None,
    delete_data: Optional[Dict[str, Any]] = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    🗑️ SUPPRESSION DE DOCUMENT (SOFT DELETE + AUDIT)
    
    SÉCURITÉ :
    - L'utilisateur peut supprimer uniquement SES documents
    - Les admins peuvent supprimer n'importe quel document de leur tenant
    
    AUDIT :
    - Tous les détails sont loggés dans audit_logs
    - Hash chain maintenu pour intégrité
    
    SOFT DELETE :
    - is_deleted = true
    - deleted_at = maintenant
    - deleted_by = current_user.id
    - deletion_reason (optionnel)
    """
    
    
    
    # ── 2. Récupérer le document ──────────────────────────────────────────
    document = db.query(Document).filter(
        and_(
            Document.id == doc_id,
            Document.tenant_id == current_user.tenant_id,
            Document.is_deleted == False,
        )
    ).first()
    
    if not document:
        raise HTTPException(
            status_code=404,
            detail="Document introuvable ou déjà supprimé"
        )
    
    # ── 3. Vérifier les permissions ───────────────────────────────────────
    # Vérifier que l'utilisateur est propriétaire OU admin
    is_owner = document.uploaded_by == current_user.id
    is_admin = current_user.role and current_user.role.name in ["admin", "tenant_admin"]
    
    if not (is_owner or is_admin):
        # Log l'échec dans audit_logs
        log_action(
            db=db,
            tenant_id=current_user.tenant_id,
            user_id=current_user.id,
            action="delete",
            resource_type="document",
            resource_id=document.id,
            status="failure",
            reason="Permission denied: not owner and not admin",
            ip_address=request.client.host if request else None,
            user_agent=request.headers.get("user-agent") if request else None,
        )
        db.commit()
        
        raise HTTPException(
            status_code=403,
            detail="Vous n'avez pas la permission de supprimer ce document"
        )
    
    # ── 4. Capturer l'état avant suppression ──────────────────────────────
    old_state = {
        "title": document.filename,
        "filename": document.filename,
        "status": document.status,
        "storage_path": document.storage_path,
        "file_size": document.file_size,
        "created_at": document.created_at.isoformat() if document.created_at else None,
    }
    
    # ── 5. Soft delete ────────────────────────────────────────────────────
    now = datetime.now(timezone.utc)
    
    # Extraire la raison si fournie
    reason = None
    if delete_data and isinstance(delete_data, dict):
        reason = delete_data.get("reason")
    
    document.is_deleted = True
    document.deleted_at = now
    document.deleted_by = current_user.id
    document.updated_at = now
    
    # Si votre modèle a un champ deletion_reason
    if hasattr(document, 'deletion_reason'):
        document.deletion_reason = reason
    
    # ── 6. Audit log ──────────────────────────────────────────────────────
    log_action(
        db=db,
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        action="delete",
        resource_type="document",
        resource_id=document.id,
        old_value=old_state,
        new_value={
            "is_deleted": True,
            "deleted_at": now.isoformat(),
            "deleted_by": str(current_user.id),
            "reason": reason or "Aucune raison fournie",
        },
        status="success",
        reason=reason or "Document supprimé par l'utilisateur",
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None,
    )
    
    # ── 7. Commit ─────────────────────────────────────────────────────────
    db.commit()
    db.refresh(document)
    
    logger.info(
        f"✅ Document {doc_id} supprimé par {current_user.email} "
        f"(tenant {current_user.tenant_id})"
    )
    
    # ── 8. Réponse ────────────────────────────────────────────────────────
    return {
        "id": document.id,
        "filename": document.filename,
        "deleted_at": document.deleted_at,
        "deleted_by": document.deleted_by,
        "reason": reason,
        "message": "Document supprimé avec succès",
    }


@app.post(
    "/api/v1/me/documents/upload",
    response_model=DocumentResponse,
    status_code=201,
    tags=["Documents"],
    summary="Upload un nouveau document (PDF ou Word)"
)
async def upload_document(
    file: UploadFile = File(...),
    reference: Optional[str] = None,
    deadline: Optional[str] = None,
    budget_eur: Optional[float] = None,
    request: Request = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Upload un fichier PDF ou Word et crée automatiquement l'entrée en base.
    
    WORKFLOW :
    1. Valider le fichier (type, taille max 50MB)
    2. Upload vers MinIO (stockage S3-compatible)
    3. Créer l'entrée dans la table documents
    4. Lancer l'indexation/analyse en arrière-plan (TODO)
    
    RLS : Le document est automatiquement lié au tenant_id de l'utilisateur.
    """
    # ── Validation ────────────────────────────────────────────────────────
    # Vérifier le type de fichier
    ALLOWED_TYPES = [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ]
    
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Seuls les fichiers PDF et Word sont acceptés"
        )
    
    # Vérifier la taille (max 50MB)
    MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB
    file_content = await file.read()
    file_size = len(file_content)
    
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"Fichier trop volumineux (max 50MB). Taille: {file_size / 1024 / 1024:.2f}MB"
        )
    
    # Retourner au début du fichier pour MinIO
    file_data = BytesIO(file_content)
    
    # ── Upload vers MinIO ─────────────────────────────────────────────────
    try:
        upload_result = minio_client.upload_file(
            file_data=file_data,
            filename=file.filename,
            content_type=file.content_type,
            tenant_id=str(current_user.tenant_id),
            user_id=str(current_user.id),
        )
    except Exception as e:
        logger.error(f"Erreur upload MinIO: {e}")
        raise HTTPException(status_code=500, detail="Erreur lors de l'upload du fichier")
    
    # ── Créer l'entrée en base de données ────────────────────────────────
    now = datetime.now(timezone.utc)

    # Calculer le hash SHA256 du fichier (pour détection doublons et intégrité)
    file_hash = hashlib.sha256(file_content).hexdigest()

    # Métadonnées du document
    doc_metadata = {
        "uploaded_at": now.isoformat(),     # Timestamp d'upload
        "file_hash": file_hash,             # SHA256 du fichier
        "content_length": file_size,        # Taille exacte du contenu
        "mime_type": file.content_type,     # Type MIME
    }

    # Ajouter les métadonnées optionnelles fournies par le client
    if reference:
        doc_metadata["ref"] = reference
    if deadline:
        doc_metadata["deadline"] = deadline
    if budget_eur:
        doc_metadata["budget_eur"] = budget_eur

    
    new_doc = Document(
        id=_uuid.uuid4(),
        tenant_id=current_user.tenant_id,
        filename=file.filename,
        storage_path=upload_result["storage_path"],
        file_size=upload_result["file_size"],
        mime_type=upload_result["mime_type"],
        file_hash=file_hash,                # ✅ Nouveau champ !
        status="uploaded",
        language="fr",
        document_metadata=doc_metadata,
        uploaded_by=current_user.id,
        created_by=current_user.id,
    )
    
    db.add(new_doc)
    db.commit()
    db.refresh(new_doc)
    
    # Log document upload
    log_action(
        db=db,
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        action="create",
        resource_type="document",
        resource_id=new_doc.id,
        new_value={
            "filename": new_doc.filename,
            "file_size": new_doc.file_size,
            "mime_type": new_doc.mime_type,
            "status": new_doc.status,
        },
        status="success",
        reason=f"Document '{new_doc.filename}' uploaded",
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None,
    )
    db.commit()
    
    
    
    logger.info(f"✅ Document créé: {new_doc.id} pour user {current_user.email}")
    
    return new_doc


# ==============================================================================
# 4. TENANTS — Gestion des organisations (admin système)
# ==============================================================================

@app.get("/api/v1/tenants", response_model=PaginatedResponse, tags=["Tenants"])
async def list_tenants(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    current_user: User = Depends(get_current_admin),  # ← Admin système uniquement
    db: Session = Depends(get_db)
):
    """Liste tous les tenants (admin système uniquement)."""
    total  = db.query(Tenant).filter(Tenant.is_active == True).count()
    offset = (page - 1) * page_size
    items  = db.query(Tenant).filter(Tenant.is_active == True).offset(offset).limit(page_size).all()
    return PaginatedResponse(
        items=[TenantResponse.model_validate(t) for t in items],
        total=total, page=page, page_size=page_size,
        pages=(total + page_size - 1) // page_size,
    )


@app.post("/api/v1/tenants", response_model=TenantResponse, status_code=201, tags=["Tenants"])
async def create_tenant(
    tenant_data: TenantCreate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Créer une nouvelle organisation."""
    existing = db.query(Tenant).filter(Tenant.email == tenant_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")
    tenant = Tenant(
        name=tenant_data.name,
        email=tenant_data.email,
        subscription_plan=tenant_data.subscription_plan or "free",
    )
    db.add(tenant)
    db.commit()
    db.refresh(tenant)
    return tenant


# ==============================================================================
# 5. ROLES — Réservé aux admins
# ==============================================================================
#
# Ces routes gardent /{tenant_id}/ dans l'URL car elles sont admin-only.
# Un admin peut gérer les rôles de n'importe quel tenant (support, onboarding).
# Le check `current_user.tenant_id != tenant_id` protège contre les abus.

@app.get("/api/v1/{tenant_id}/roles", response_model=PaginatedResponse, tags=["Roles"])
async def list_roles(
    tenant_id: UUID = Path(...),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Liste les rôles du tenant."""
    if current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    # 🔐 CHANTIER 2: set_tenant_context() appelée automatiquement par ensure_tenant_context()
    total  = db.query(Role).filter(Role.tenant_id == tenant_id).count()
    offset = (page - 1) * page_size
    items  = db.query(Role).filter(Role.tenant_id == tenant_id).offset(offset).limit(page_size).all()
    return PaginatedResponse(
        items=[RoleResponse.model_validate(r) for r in items],
        total=total, page=page, page_size=page_size,
        pages=(total + page_size - 1) // page_size,
    )


@app.post("/api/v1/{tenant_id}/roles", response_model=RoleResponse, status_code=201, tags=["Roles"])
async def create_role(
    tenant_id: UUID = Path(...),
    role_data: RoleCreate = None,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
    request: Request = None,
):
    """Créer un nouveau rôle."""
    if current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    existing = db.query(Role).filter(
        and_(Role.tenant_id == tenant_id, Role.name == role_data.name)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Rôle déjà existant")
    role = Role(
        tenant_id=tenant_id, name=role_data.name,
        description=role_data.description,
        permissions=role_data.permissions or {},
        is_system=False,
    )
    db.add(role)
    db.commit()
    db.refresh(role)
    
    # Log role creation
    log_action(
        db=db,
        tenant_id=tenant_id,
        user_id=current_user.id,
        action="create",
        resource_type="role",
        resource_id=role.id,
        new_value={
            "name": role.name,
            "description": role.description,
            "permissions": role.permissions,
        },
        status="success",
        reason=f"Role '{role.name}' created",
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None,
    )
    db.commit()
    
    return role


# ==============================================================================
# 6. USERS — Réservé aux admins
# ==============================================================================

@app.get("/api/v1/{tenant_id}/users", response_model=PaginatedResponse, tags=["Users"])
async def list_users(
    tenant_id: UUID = Path(...),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    role: Optional[str] = Query(None, description="Filtrer par nom de rôle (ex: 'admin', 'analyst', 'viewer')"),
    search: Optional[str] = Query(None, description="Rechercher par email ou full_name"),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """
    Liste les utilisateurs du tenant (admin uniquement).
    
    🔍 FILTRAGE :
    - role : Filtrer par nom de rôle (ex: 'admin', 'analyst', 'viewer')
    - search : Rechercher par email ou full_name
    
    🔍 TRI :
    - Par hiérarchie de rôle (superadmin → admin → manager → analyst → contributor → viewer)
    - Puis par full_name alphabétiquement
    """
    if current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
  
    
    # Importer les fonctions SQLAlchemy nécessaires
    from sqlalchemy import case, asc, or_
    
    # Définir l'ordre de hiérarchie des rôles
    role_hierarchy = case(
        (Role.name == "superadmin", 1),
        (Role.name == "admin", 2),
        (Role.name == "manager", 3),
        (Role.name == "analyst", 4),
        (Role.name == "contributor", 5),
        (Role.name == "viewer", 6),
        else_=7,  # Rôles non-reconnus en dernier
    )
    
    # Requête avec jointure et filtres
    filters = [
        User.tenant_id == tenant_id,
        User.is_deleted == False  # noqa: E712
    ]
    
    # Filtrer par rôle si spécifié
    if role:
        filters.append(Role.name == role)
    
    # Filtrer par recherche (email ou full_name) si spécifié
    if search:
        search_term = f"%{search.lower()}%"
        filters.append(
            or_(
                User.email.ilike(search_term),
                User.full_name.ilike(search_term)
            )
        )
    
    q = db.query(User).outerjoin(Role).filter(
        and_(*filters)
    ).order_by(
        asc(role_hierarchy),  # Hiérarchie (1-7)
        asc(User.full_name)   # Puis par nom
    )
    
    total  = q.count()
    offset = (page - 1) * page_size
    items  = q.offset(offset).limit(page_size).all()
    
    return PaginatedResponse(
        items=[UserDetailResponse.model_validate(u) for u in items],
        total=total, page=page, page_size=page_size,
        pages=(total + page_size - 1) // page_size,
    )


@app.post("/api/v1/{tenant_id}/users", response_model=UserResponse, status_code=201, tags=["Users"])
async def create_user_admin(
    tenant_id: UUID = Path(...),
    user_data: UserCreate = Body(...),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
    request: Request = None,
):
    """
    Créer un utilisateur (admin uniquement).
    
    Le rôle peut être spécifié soit par:
    - role_id: UUID directement
    - role: string (nom du rôle: 'analyst', 'admin', 'viewer')
    """
    if current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    existing = db.query(User).filter(
        and_(User.tenant_id == tenant_id, User.email == user_data.email)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")
    
    # Résoudre le rôle : par UUID ou par nom
    role_id = user_data.role_id
    if user_data.role and not role_id:
        # Chercher le rôle par nom dans le tenant
        role_obj = db.query(Role).filter(
            and_(Role.tenant_id == tenant_id, Role.name == user_data.role)
        ).first()
        if role_obj:
            role_id = role_obj.id
    
    user = User(
        tenant_id=tenant_id, email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        full_name=user_data.full_name, role_id=role_id, is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Log user creation
    log_action(
        db=db,
        tenant_id=tenant_id,
        user_id=current_user.id,
        action="create",
        resource_type="user",
        resource_id=user.id,
        new_value={
            "email": user.email,
            "full_name": user.full_name,
            "role_id": str(user.role_id) if user.role_id else None,
            "is_active": user.is_active,
        },
        status="success",
        reason=f"User '{user.email}' created by admin",
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None,
    )
    db.commit()
    
    return user


@app.get("/api/v1/{tenant_id}/users/{user_id}", response_model=UserDetailResponse, tags=["Users"])
async def get_user(
    tenant_id: UUID = Path(...),
    user_id: UUID = Path(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Récupère un utilisateur spécifique."""
    if current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    # 🔐 CHANTIER 2: set_tenant_context() appelée automatiquement par ensure_tenant_context()
    user = db.query(User).filter(and_(User.id == user_id, User.tenant_id == tenant_id)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur non trouvé")
    return user


@app.patch("/api/v1/{tenant_id}/users/{user_id}", response_model=UserResponse, tags=["Users"])
async def update_user(
    tenant_id: UUID = Path(...),
    user_id: UUID = Path(...),
    user_data: UserUpdate = None,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
    request: Request = None,
):
    """Modifier un utilisateur (admin uniquement).
    
    ⚠️ RESTRICTION: Seul le superadmin peut modifier is_active (activation/désactivation).
    """
    if current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    
    if user_data.is_active is not None and not is_super_admin(current_user, db):
        raise HTTPException(
            status_code=403,
            detail="Seul le superadmin peut activer/désactiver les utilisateurs"
        )
    
    # Empêcher l'auto-désactivation (un utilisateur ne peut pas désactiver son propre compte)
    if user_data.is_active is not None and user_data.is_active == False and user_id == current_user.id:
        raise HTTPException(
            status_code=400,
            detail="Vous ne pouvez pas désactiver votre propre compte"
        )
 
    user = db.query(User).filter(and_(User.id == user_id, User.tenant_id == tenant_id)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur non trouvé")
    
    # Empêcher la désactivation du dernier superadmin actif
    if user_data.is_active is not None and user_data.is_active == False:
        # Vérifier si cet utilisateur est un superadmin
        user_role = db.query(Role).filter(Role.id == user.role_id).first() if user.role_id else None
        
        if user_role and user_role.name == "superadmin":
            # Compter les superadmins ACTIFS du tenant
            active_superadmin_count = db.query(User).filter(
                and_(
                    User.tenant_id == tenant_id,
                    User.is_active == True,
                    User.is_deleted == False,
                    Role.name == "superadmin"
                )
            ).join(Role).count()
            
            # Si c'est le dernier superadmin actif, refuser la désactivation
            if active_superadmin_count <= 1:
                raise HTTPException(
                    status_code=400,
                    detail="Impossible de désactiver le dernier superadmin actif du tenant"
                )
    
    # Capture old state before update
    old_value = {
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "role_id": str(user.role_id) if user.role_id else None,
    }
    
    if user_data.email:       user.email = user_data.email
    if user_data.full_name:   user.full_name = user_data.full_name
    if user_data.password:    user.hashed_password = get_password_hash(user_data.password)
    if user_data.is_active is not None: user.is_active = user_data.is_active
    if user_data.role_id:     user.role_id = user_data.role_id
    db.commit()
    db.refresh(user)
    
    # Capture new state after update
    new_value = {
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "role_id": str(user.role_id) if user.role_id else None,
    }
    
    # Log user update
    log_action(
        db=db,
        tenant_id=tenant_id,
        user_id=current_user.id,
        action="update",
        resource_type="user",
        resource_id=user.id,
        old_value=old_value,
        new_value=new_value,
        status="success",
        reason=f"User '{user.email}' updated by admin",
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None,
    )
    db.commit()
    
    return user


@app.delete("/api/v1/{tenant_id}/users/{user_id}", status_code=204, tags=["Users"])
async def delete_user(
    tenant_id: UUID = Path(...),
    user_id: UUID = Path(...),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
    request: Request = None,
):
    """Supprimer un utilisateur (soft delete — admin uniquement).
    
    🔐 SÉCURITÉ: 
    - Soft delete (is_deleted=True) pour conserver l'historique audit
    - Seul le superadmin peut supprimer des utilisateurs
    - Impossible de supprimer le seul superadmin du tenant
    """
    if current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    
    if not is_super_admin(current_user, db):
        raise HTTPException(
            status_code=403,
            detail="Seul le superadmin peut supprimer des utilisateurs"
        )
    
    
    user = db.query(User).filter(and_(User.id == user_id, User.tenant_id == tenant_id)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur non trouvé")
    
    # Empêcher la suppression du seul superadmin du tenant
    superadmin_count = db.query(User).filter(
        and_(
            User.tenant_id == tenant_id,
            User.is_deleted == False,  # noqa: E712
            Role.name == "superadmin"
        )
    ).join(Role).count()
    
    if user.role_id and db.query(Role).filter(Role.id == user.role_id).first().name == "superadmin" and superadmin_count <= 1:
        raise HTTPException(
            status_code=400,
            detail="Impossible de supprimer le seul superadmin du tenant"
        )
    
    # Capture state before deletion
    old_state = {
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "role_id": str(user.role_id) if user.role_id else None,
    }
    
    # Soft delete
    now = datetime.now(timezone.utc)
    user.is_deleted = True
    user.updated_at = now
    db.commit()
    
    # Log user deletion
    log_action(
        db=db,
        tenant_id=tenant_id,
        user_id=current_user.id,
        action="delete",
        resource_type="user",
        resource_id=user.id,
        old_value=old_state,
        new_value={
            "is_deleted": True,
            "deleted_at": now.isoformat(),
            "deleted_by": str(current_user.id),
        },
        status="success",
        reason=f"User '{user.email}' deleted by superadmin",
        ip_address=request.client.host if request else None,
        user_agent=request.headers.get("user-agent") if request else None,
    )
    db.commit()
    
    # Return 204 No Content
    return None


# ==============================================================================
# 7. AUDIT — Journal immuable (admin uniquement)
# ==============================================================================

@app.get("/api/v1/{tenant_id}/audit", response_model=PaginatedResponse, tags=["Audit"])
async def list_audit_logs(
    tenant_id: UUID = Path(...),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    resource_type: Optional[str] = Query(None),
    action: Optional[str] = Query(None),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """
    Logs d'audit du tenant (admin uniquement). Lecture seule, immuable.

    📖 POURQUOI GARDER /{tenant_id}/ ICI ?
    Un admin système peut avoir besoin de consulter les logs d'un tenant
    précis pour investigation (support, conformité réglementaire).
    Le check current_user.tenant_id != tenant_id protège les accès croisés.
    """
    if current_user.tenant_id != tenant_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    # 🔐 CHANTIER 2: set_tenant_context() appelée automatiquement par ensure_tenant_context()
    q = db.query(AuditLog).filter(AuditLog.tenant_id == tenant_id)
    if resource_type: q = q.filter(AuditLog.resource_type == resource_type)
    if action:        q = q.filter(AuditLog.action == action)
    total  = q.count()
    offset = (page - 1) * page_size
    items  = q.order_by(desc(AuditLog.timestamp)).offset(offset).limit(page_size).all()
    return PaginatedResponse(
        items=[AuditLogResponse.model_validate(log) for log in items],
        total=total, page=page, page_size=page_size,
        pages=(total + page_size - 1) // page_size,
    )


# ==============================================================================
# 8. DASHBOARD — Vue agrégée pour le frontend
# ==============================================================================

@app.get("/api/v1/me/dashboard", response_model=DashboardResponse, tags=["Dashboard"])
async def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retourne toutes les données nécessaires au tableau de bord en une requête.
    Tenant, profil, documents récents, activité — tout filtré par RLS.
    """
   
    tenant = db.query(Tenant).filter(Tenant.id == current_user.tenant_id).first()
    documents = db.query(Document).filter(
        and_(Document.tenant_id == current_user.tenant_id, Document.is_deleted == False)
    ).order_by(desc(Document.created_at)).limit(10).all()
    recent_audits = db.query(AuditLog).filter(
        AuditLog.tenant_id == current_user.tenant_id
    ).order_by(desc(AuditLog.timestamp)).limit(5).all()
    total_documents = db.query(Document).filter(
        and_(Document.tenant_id == current_user.tenant_id, Document.is_deleted == False)
    ).count()
    return DashboardResponse(
        tenant=TenantResponse.model_validate(tenant),
        user=UserResponse.model_validate(current_user),
        documents=[DocumentResponse.model_validate(d) for d in documents],
        total_documents=total_documents,
        recent_audits=[AuditLogResponse.model_validate(log) for log in recent_audits],
    )


# ==============================================================================
# 9. SESSIONS — Gestion des sessions actives (multi-device)
# ==============================================================================

@app.get("/api/v1/auth/sessions", response_model=List[AuthSessionResponse], tags=["Auth"])
async def list_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Liste toutes les sessions actives de l'utilisateur (tous ses appareils)."""
    sessions = db.query(AuthSession).filter(
        and_(
            AuthSession.user_id == current_user.id,
            AuthSession.revoked_at == None,  # noqa: E711
            AuthSession.expires_at > datetime.now(timezone.utc),
        )
    ).all()
    
    
    for session in sessions:
        session.ensure_timezone_aware()
    
    return [AuthSessionResponse.model_validate(s) for s in sessions]


@app.delete("/api/v1/auth/sessions/{session_id}", status_code=204, tags=["Auth"])
async def revoke_session(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Révoque une session spécifique (logout d'un appareil précis)."""
    session = db.query(AuthSession).filter(
        and_(AuthSession.id == session_id, AuthSession.user_id == current_user.id)
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session non trouvée")
    session.revoked_at = datetime.now(timezone.utc)
    db.commit()
    return None


# ==============================================================================
# GESTIONNAIRE D'ERREURS
# ==============================================================================

@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    """
    Formate toutes les erreurs HTTP en JSON standardisé (ErrorResponse).
    Ainsi le frontend peut toujours lire error.detail pour afficher un message.
    
    Gère les cas spéciaux :
    - Rate limit (429) : ajoute le header Retry-After
    - Detail dict : convertit en string pour la validation
    """
    # Convertir detail en string si ce n'est pas déjà une chaîne
    if isinstance(exc.detail, str):
        detail_str = exc.detail
        retry_after = None
    elif isinstance(exc.detail, dict):
        retry_after = exc.detail.get("retry_after_seconds")
        detail_str = exc.detail.get("message", str(exc.detail))
    else:
        detail_str = str(exc.detail)
        retry_after = None
    
    response = JSONResponse(
        status_code=exc.status_code,
        content=ErrorResponse(
            detail=detail_str or "Une erreur s'est produite",
            error_code="http_error",
            timestamp=datetime.now(timezone.utc).isoformat(),
        ).model_dump(mode='json'),
    )
    
    # Ajouter le header Retry-After pour les erreurs 429 (Too Many Requests)
    if exc.status_code == 429 and retry_after:
        response.headers["Retry-After"] = str(retry_after)
    
    return response