#!/usr/bin/env python3
"""
Script pour assigner le rôle superadmin à l'utilisateur qui a créé le compte
"""
import os
import sys
from sqlalchemy import create_engine, text, and_
from sqlalchemy.orm import sessionmaker

# Configuration de la base de données
DB_URL = os.getenv("DATABASE_URL", "postgresql://tenderai:tenderai@localhost:5432/tenderai")

def fix_admin_role():
    """Assigne le rôle superadmin à nourhen.toumi@supcom.tn"""
    
    engine = create_engine(DB_URL)
    Session = sessionmaker(bind=engine)
    session = Session()
    
    try:
        email = "nourhen.toumi@supcom.tn"
        
        # 1. Trouver l'utilisateur
        user = session.execute(
            text("""
            SELECT id, tenant_id, role_id FROM users 
            WHERE email = :email AND is_deleted = false
            """),
            {"email": email}
        ).first()
        
        if not user:
            print(f"❌ Utilisateur {email} non trouvé")
            return False
        
        user_id, tenant_id, current_role_id = user
        print(f"✅ Utilisateur trouvé: {user_id}")
        print(f"   Tenant: {tenant_id}")
        print(f"   Rôle actuel: {current_role_id}")
        
        # 2. Trouver le rôle superadmin pour ce tenant
        role = session.execute(
            text("""
            SELECT id, name FROM roles 
            WHERE tenant_id = :tenant_id AND name = 'superadmin'
            """),
            {"tenant_id": tenant_id}
        ).first()
        
        if not role:
            print(f"❌ Rôle superadmin non trouvé pour le tenant {tenant_id}")
            return False
        
        role_id, role_name = role
        print(f"✅ Rôle superadmin trouvé: {role_id} ({role_name})")
        
        # 3. Assigner le rôle à l'utilisateur
        session.execute(
            text("""
            UPDATE users 
            SET role_id = :role_id 
            WHERE id = :user_id
            """),
            {"role_id": role_id, "user_id": user_id}
        )
        
        session.commit()
        print(f"✅ Rôle superadmin assigné à {email}")
        
        # 4. Vérifier que c'est bien assigné
        user_check = session.execute(
            text("""
            SELECT role_id FROM users WHERE id = :user_id
            """),
            {"user_id": user_id}
        ).first()
        
        if user_check and user_check[0] == role_id:
            print(f"✅ Vérification: Rôle correctement assigné!")
            return True
        else:
            print(f"❌ Vérification échouée")
            return False
            
    except Exception as e:
        print(f"❌ Erreur: {str(e)}")
        session.rollback()
        return False
    finally:
        session.close()

if __name__ == "__main__":
    print("=" * 60)
    print("FIX ADMIN ROLE SCRIPT")
    print("=" * 60)
    success = fix_admin_role()
    sys.exit(0 if success else 1)
