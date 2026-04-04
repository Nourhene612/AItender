# ==============================================================================
# app/seeds/rbac_seed.py — Seed des rôles système avec permissions RBAC
# ==============================================================================
#
# 🎯 RÔLE DE CE FICHIER :
# Insère les 6 rôles système (superadmin, admin, manager, analyst, contributor,
# viewer) dans la table `roles` au premier démarrage.
#
# 💡 QU'EST-CE QU'UN SEED ?
# Un "seed" = données initiales nécessaires au fonctionnement de l'app.
# Sans ces rôles, aucun utilisateur ne peut être assigné à un rôle.
#
# 🔁 IDEMPOTENCE :
# ON CONFLICT DO NOTHING garantit que relancer ce script ne crée pas
# de doublons. On peut l'appeler autant de fois qu'on veut sans risque.
#
# 🔑 UUIDS FIXES :
# Les IDs des rôles système sont des UUIDs FIXES (pas générés aléatoirement).
# Pourquoi ? Pour que dev, staging et prod partagent les mêmes IDs.
# Si on utilisait uuid4(), chaque déploiement aurait des IDs différents,
# ce qui casse les foreign keys et les seeds dépendants.
#
# 👥 RÔLES CRÉÉS :
# 1. superadmin   → Admin système global   (admin:all)
# 2. admin        → Admin tenant           (tout sauf admin:all)
# 3. manager      → Gestionnaire           (documents + users + reports)
# 4. analyst      → Analyste               (lecture + analyse + rapport)
# 5. contributor  → Contributeur           (création de documents)
# 6. viewer       → Lecteur                (lecture seule)
#
# 📋 PERMISSIONS (14 au total) :
# - documents : read, write, delete, analyze
# - users     : read, write, delete
# - tenants   : read, write
# - reports   : read, generate
# - audit     : read
# - admin     : all
#
# ==============================================================================

from sqlalchemy.orm import Session
from sqlalchemy import text
import json


def seed_rbac_roles(db: Session) -> None:
    """
    Insère les 6 rôles système dans la table `roles`.

    Utilise ON CONFLICT (tenant_id, name) DO NOTHING pour l'idempotence :
    relancer ce seed ne créera jamais de doublons ni d'erreurs.

    Args:
        db : Session SQLAlchemy active

    Exemple d'utilisation dans une migration Alembic :
        def upgrade():
            from app.seeds.rbac_seed import seed_rbac_roles
            from app.database import SessionLocal
            db = SessionLocal()
            seed_rbac_roles(db)
            db.close()

    Exemple en script autonome :
        if __name__ == "__main__":
            from app.database import SessionLocal
            db = SessionLocal()
            seed_rbac_roles(db)
    """

    print("\n" + "=" * 80)
    print("🌱 Seeding 6 rôles système avec permissions RBAC")
    print("=" * 80)

    # ✅ UUID FIXE pour le tenant système
    # Ce tenant "virtuel" héberge tous les rôles système.
    # L'UUID tout-zéro est une convention pour les entités système.
    system_tenant_id = "00000000-0000-0000-0000-000000000000"

    # ✅ UUIDs FIXES pour chaque rôle
    # Ces UUIDs ne changent jamais, même entre déploiements.
    # → Cohérence garantie entre dev / staging / prod.
    # → Les autres seeds peuvent référencer ces IDs en dur.
    roles = [
        {
            "id": "10000000-0000-0000-0000-000000000001",
            "tenant_id": system_tenant_id,
            "name": "superadmin",
            "description": "Accès complet au système (super administrateur)",
            "permissions": {"admin": "all"},
            "is_system": True,
        },
        {
            "id": "10000000-0000-0000-0000-000000000002",
            "tenant_id": system_tenant_id,
            "name": "admin",
            "description": "Administrateur tenant — gestion complète sans accès admin:all",
            "permissions": {
                "documents": ["read", "write", "delete", "analyze"],
                "users":     ["read", "write", "delete"],
                "tenants":   ["read", "write"],
                "reports":   ["read", "generate"],
                "audit":     ["read"],
            },
            "is_system": True,
        },
        {
            "id": "10000000-0000-0000-0000-000000000003",
            "tenant_id": system_tenant_id,
            "name": "manager",
            "description": "Gestionnaire — lecture/écriture documents, gestion utilisateurs limitée",
            "permissions": {
                "documents": ["read", "write", "analyze"],
                "users":     ["read", "write"],
                "tenants":   ["read"],
                "reports":   ["read", "generate"],
                "audit":     ["read"],
            },
            "is_system": True,
        },
        {
            "id": "10000000-0000-0000-0000-000000000004",
            "tenant_id": system_tenant_id,
            "name": "analyst",
            "description": "Analyste — lecture documents et rapports, analyse de conformité",
            "permissions": {
                "documents": ["read", "analyze"],
                "users":     ["read"],
                "reports":   ["read", "generate"],
                "audit":     ["read"],
            },
            "is_system": True,
        },
        {
            "id": "10000000-0000-0000-0000-000000000005",
            "tenant_id": system_tenant_id,
            "name": "contributor",
            "description": "Contributeur — création et modification de documents",
            "permissions": {
                "documents": ["read", "write"],
                "users":     ["read"],
                "reports":   ["read"],
            },
            "is_system": True,
        },
        {
            "id": "10000000-0000-0000-0000-000000000006",
            "tenant_id": system_tenant_id,
            "name": "viewer",
            "description": "Lecteur — accès lecture seule aux documents et rapports",
            "permissions": {
                "documents": ["read"],
                "reports":   ["read"],
            },
            "is_system": True,
        },
    ]

    # SQL : INSERT avec ON CONFLICT DO NOTHING
    # Si un rôle existe déjà (même tenant_id + name), on l'ignore silencieusement.
    # Cela rend ce script sûr à relancer autant de fois que nécessaire.
    insert_sql = """
        INSERT INTO roles (id, tenant_id, name, description, permissions, is_system, created_at, updated_at)
        VALUES (:id, :tenant_id, :name, :description, :permissions::jsonb, :is_system, NOW(), NOW())
        ON CONFLICT (tenant_id, name) DO NOTHING;
    """
    # Note : `::jsonb` cast explicite pour PostgreSQL — nécessaire quand on
    # passe une chaîne JSON dans une colonne JSONB via un paramètre texte.

    inserted = 0
    for idx, role in enumerate(roles, 1):
        try:
            db.execute(
                text(insert_sql),
                {
                    "id":          role["id"],
                    "tenant_id":   role["tenant_id"],
                    "name":        role["name"],
                    "description": role["description"],
                    # json.dumps() convertit le dict Python en chaîne JSON
                    # PostgreSQL la reçoit et la cast en JSONB via ::jsonb
                    "permissions": json.dumps(role["permissions"]),
                    "is_system":   role["is_system"],
                },
            )
            print(f"  [{idx}/6] ✅ {role['name']:15} → {role['description']}")
            inserted += 1
        except Exception as e:
            print(f"  [{idx}/6] ⚠️  {role['name']:15} → Erreur : {e}")
            db.rollback()  # Rollback partiel pour ne pas bloquer les suivants
            raise           # On remonte l'erreur — un rôle manquant est critique

    # Commit une seule fois à la fin (plus efficace qu'un commit par rôle)
    db.commit()

    print("\n" + "=" * 80)
    print(f"✅ RBAC Seeding terminé — {inserted}/6 rôles insérés")
    print("=" * 80 + "\n")


# ==============================================================================
# 🔧 VÉRIFICATION : Affiche les rôles existants dans la DB
# ==============================================================================

def verify_rbac_roles(db: Session) -> None:
    """
    Vérifie et affiche les rôles système présents dans la base de données.

    Utile pour confirmer que le seed s'est bien exécuté.

    Args:
        db : Session SQLAlchemy active

    Output exemple :
        ✅ 6 rôles trouvés :
        • superadmin    [SYSTEM]   : 1 module(s) → admin
        • admin         [SYSTEM]   : 5 module(s) → documents, users, tenants, reports, audit
        ...
    """
    print("\n" + "=" * 80)
    print("🔍 Vérification des rôles RBAC")
    print("=" * 80)

    system_tenant_id = "00000000-0000-0000-0000-000000000000"

    # ✅ Sélection avec alias de colonnes nommées
    # On utilise des noms explicites pour accéder via row._mapping["name"]
    # plutôt que row[1] — plus lisible et résistant aux changements de SELECT.
    result = db.execute(
        text("""
            SELECT id, name, permissions, is_system
            FROM roles
            WHERE tenant_id = :tenant_id
            ORDER BY name ASC
        """),
        {"tenant_id": system_tenant_id}
    )

    rows = result.fetchall()

    if not rows:
        print("❌ Aucun rôle trouvé — pensez à exécuter seed_rbac_roles()")
        print("=" * 80 + "\n")
        return

    print(f"\n✅ {len(rows)} rôles trouvés :\n")

    for row in rows:
        # ✅ Accès par nom de colonne via _mapping (plus robuste qu'un index)
        mapping = row._mapping
        name      = mapping["name"]
        is_system = mapping["is_system"]
        raw_perms = mapping["permissions"]

        # ✅ FIX : PostgreSQL (JSONB) peut retourner un dict directement.
        # json.loads() planterait si on lui passe un dict au lieu d'une chaîne.
        # On gère les deux cas : string JSON ou dict natif.
        if isinstance(raw_perms, str):
            permissions = json.loads(raw_perms)
        elif isinstance(raw_perms, dict):
            permissions = raw_perms  # Déjà désérialisé par SQLAlchemy/psycopg2
        else:
            permissions = {}

        perm_count   = len(permissions)
        perm_modules = ", ".join(permissions.keys()) if permissions else "—"
        system_label = "[SYSTEM]" if is_system else "[CUSTOM]"

        print(f"  • {name:15} {system_label:10} : {perm_count} module(s) → {perm_modules}")

    print("\n" + "=" * 80 + "\n")


# ==============================================================================
# 🚀 EXÉCUTION DIRECTE (script autonome)
# ==============================================================================

if __name__ == "__main__":
    """
    Permet d'exécuter le seed directement en CLI :

        $ python -m app.seeds.rbac_seed

    Ou depuis le répertoire backend/ :

        $ python -m services.api-gateway.app.seeds.rbac_seed
    """
    import sys
    import os

    # Ajoute le répertoire parent au PYTHONPATH pour les imports relatifs
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

    from app.database import SessionLocal

    print("🌱 RBAC Seeding Script — démarrage")

    db = SessionLocal()

    try:
        seed_rbac_roles(db)
        verify_rbac_roles(db)
        print("✅ Seeding terminé avec succès !")
    except Exception as e:
        print(f"❌ Erreur pendant le seeding : {e}")
        db.rollback()
        raise
    finally:
        db.close()