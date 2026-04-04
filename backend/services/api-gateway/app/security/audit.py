# ==============================================================================
# AUDIT.PY — Fonctions utilitaires pour les logs d'audit immuables
# ==============================================================================
#
# 🎯 INTÉGRITÉ DE LA CHAÎNE D'AUDIT :
#    Chaque log d'audit contient le hash SHA-256 du log précédent.
#    Cela crée une chaîne immuable : si quelqu'un modifie un ancien log,
#    tous les hashes suivants deviennent invalides.
#

import hashlib
import json
from typing import Optional, Dict, Any
from uuid import UUID
from sqlalchemy.orm import Session
from app.models import AuditLog


def compute_audit_hash(entry: Dict[str, Any], previous_hash: Optional[str]) -> str:
    """
    Calcule le hash SHA-256 d'une entrée d'audit.
    
    La chaîne d'audit fonctionne comme une blockchain :
    - Hash actuel = SHA-256(contenu_actuel + hash_précédent)
    - Si quelqu'un modifie un log ancien, tous les hashes suivants changent
    - Un vérificateur peut detecter une falsification en comparant les chaînes
    
    Args:
        entry: Dict contenant tenant_id, user_id, action, timestamp, ip_address, etc.
        previous_hash: Le hash du log précédent (ou None si c'est le premier log)
    
    Returns:
        str: Le hash SHA-256 en hexadécimal (64 caractères)
    """
    # Convertir le dict en JSON canonique (clés triées, values sérialisées)
    content = json.dumps(entry, sort_keys=True, default=str)
    
    # Ajouter le hash précédent pour créer la chaîne
    content += (previous_hash or "")
    
    # Calculer le SHA-256
    return hashlib.sha256(content.encode()).hexdigest()


def get_previous_audit_hash(db: Session) -> Optional[str]:
    """
    Récupère le hash du dernier log d'audit enregistré.
    
    Utilisé pour créer la chaîne : chaque nouveau log contient le hash
    du log précédent.
    
    Args:
        db: Session SQLAlchemy
    
    Returns:
        str: Le hash du dernier log, ou None si c'est le premier log
    """
    last_log = db.query(AuditLog).order_by(AuditLog.id.desc()).first()
    return last_log.hash if last_log else None
