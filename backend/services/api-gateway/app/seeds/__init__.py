# ==============================================================================
# app/seeds/__init__.py — Package des scripts de seed
# ==============================================================================
#
# 🎯 RÔLE DE CE FICHIER :
# Centralise et expose les fonctions de seed pour toute l'application.
#
# Un "seed" = insertion de données initiales indispensables au démarrage.
# Sans ces données, l'application ne peut pas fonctionner correctement
# (pas de rôles → pas d'utilisateurs assignables → app inutilisable).
#
# 📦 SEEDS DISPONIBLES :
# ──────────────────────
# rbac_seed.py
#   └── seed_rbac_roles()    : Insère les 6 rôles système (superadmin → viewer)
#   └── verify_rbac_roles()  : Vérifie que les rôles sont bien présents en DB
#
# 🔁 ORDRE D'EXÉCUTION RECOMMANDÉ :
# 1. seed_rbac_roles()    ← toujours en premier (les autres seeds en dépendent)
# 2. (futurs seeds utilisateurs, tenants, etc.)
#
# 💡 UTILISATION TYPIQUE (dans une migration Alembic) :
#
#   from app.seeds import seed_rbac_roles
#   from app.database import SessionLocal
#
#   def upgrade():
#       db = SessionLocal()
#       try:
#           seed_rbac_roles(db)
#       finally:
#           db.close()
#
# ==============================================================================

from .rbac_seed import seed_rbac_roles, verify_rbac_roles

__all__ = [
    "seed_rbac_roles",    # Insère les 6 rôles système
    "verify_rbac_roles",  # Vérifie les rôles en DB (utile pour debug/CI)
]