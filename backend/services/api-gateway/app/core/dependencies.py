# ==============================================================================
# DEPENDENCIES.PY — Injection de dépendances centralisée pour FastAPI
# ==============================================================================
#
# 🎯 OBJECTIF :
# Centraliser toutes les dépendances FastAPI en un seul endroit.
# Les endpoints n'importent que depuis ce fichier.
#
# 📖 POURQUOI CE FICHIER ?
# ------------------------
# Sans ce fichier, chaque endpoint devrait importer séparément :
#   from ..database import get_db
#   from ..auth import get_current_user
#   from ..core.authz import require_permission, require_role
#
# Avec ce fichier, un seul import suffit :
#   from ..core.dependencies import get_db, get_current_user, require_permission
#
# ⚠️ CE FICHIER NE DÉFINIT RIEN — il réexporte depuis les vrais modules.
# - Logique d'authentification → auth.py
# - Logique de permissions    → authz.py (qui importe depuis permissions.py)
# - Session DB                → database.py
#
# ==============================================================================

from typing import Optional
from fastapi import Depends, HTTPException, status, Header
from sqlalchemy.orm import Session
from uuid import UUID

from ..database import get_db as _get_db, set_tenant_context
from ..auth import get_current_user as _get_current_user
from ..models.user import User
from ..security.api_keys import verify_api_key

# ✅ Importer depuis authz.py qui est lui-même la source centralisée
from .authz import (
    require_permission,   # Dépendance par permission "module:action"
    require_role,         # Dépendance par rôle exact
    require_any_role,     # Dépendance acceptant plusieurs rôles
    check_permission,     # Fonction utilitaire de vérification
)


get_db = _get_db


# ==============================================================================
# 🔐 AUTHENTIFICATION JWT
# ==============================================================================
#
# Même chose que get_db : réexporter directement la dépendance originale.
# auth.py contient get_current_user() qui :
#   1. Extrait le JWT du header Authorization
#   2. Vérifie la signature EdDSA
#   3. Vérifie que la session n'est pas révoquée
#   4. Charge et retourne l'objet User depuis la DB

get_current_user = _get_current_user


# ==============================================================================
# 🔐 AUTHENTIFICATION COMBINÉE (JWT ou API Key)
# ==============================================================================
#
# 🎯 OBJECTIF :
# Dépendance qui accepte SOIT un JWT SOIT une clé API
# Utilisée par les endpoints qui supportent les deux modes
#
# PRIORITY :
#   1. X-API-Key header → vérifier comme clé API
#   2. Authorization header → vérifier comme JWT
#   3. Aucun des deux → 401 Unauthorized
#

async def get_current_auth(
    db: Session = Depends(get_db),
    x_api_key: Optional[str] = Header(None),
) -> dict:
    """
    Dépendance pour authentification combinée (JWT ou API Key).
    
    🔐 LOGIQUE :
    1. Si X-API-Key header présent → vérifier la clé API
    2. Sinon → essayer JWT (via get_current_user)
    3. Aucun → 401 Unauthorized
    
    RETURNS:
        Dict avec :
        {
            "type": "jwt" | "api_key",
            "user_id": UUID,
            "tenant_id": UUID,
            "permissions": list (si API key),
            "user": User object (si JWT),
        }
    
    RAISES:
        HTTPException(401) si authentification invalide
    """
    from ..auth import get_current_user
    
    # ── PRIORITÉ 1 : X-API-Key header ──────────────────────────────────────
    if x_api_key:
        auth_result = verify_api_key(x_api_key, db)
        
        if not auth_result:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Clé API invalide, révoquée ou expirée.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
       
        set_tenant_context(db, UUID(auth_result["tenant_id"]))
        
        return {
            "type": "api_key",
            "auth_result": auth_result,
            **auth_result,  # Expand tenant_id, user_id, permissions
        }
    
    # ── PRIORITÉ 2 : Authorization header (JWT) ────────────────────────────
    # Appel get_current_user qui:
    # - Extrait le JWT
    # - Vérifie la signature
    # - Défini set_tenant_context() lui-même
    # - Retourne l'objet User
    
    try:
        user = await get_current_user(db=db)
        
        return {
            "type": "jwt",
            "user": user,
            "user_id": str(user.id),
            "tenant_id": str(user.tenant_id),
        }
    except HTTPException:
        # Pas de JWT valide non plus
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentification requise. Fournissez un JWT ou une clé API.",
            headers={"WWW-Authenticate": "Bearer, ApiKey"},
        )






__all__ = [
    # DB
    "get_db",
    # Auth
    "get_current_user",
    # RBAC
    "require_permission",
    "require_role",
    "require_any_role",
    "check_permission",
]