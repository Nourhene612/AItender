# ==============================================================================
# ENUMERATIONS - 📋 Constantes pour statuts et types
# ==============================================================================
#
# 🎯 OBJECTIF :
# Définir des constantes réutilisables pour éviter les erreurs de typage
# et garantir la cohérence des valeurs dans toute l'application
#
# ✅ AVANTAGES DES ENUMS :
# - Autocomplétion dans l'IDE (évite les typos)
# - Validation automatique (impossible d'utiliser une valeur invalide)
# - Documentation claire des valeurs possibles
# - Facilite les refactorings (changer une valeur à un seul endroit)
#
# 🚫 SANS ENUM (❌ MAUVAIS) :
# document.status = "complet"  # Typo ! Devrait être "completed"
# if user.plan == "Free":      # Incohérent ! Devrait être "free"
#
# ✅ AVEC ENUM (✅ BON) :
# document.status = DocumentStatus.COMPLETED  # Autocomplétion + validation
# if user.plan == SubscriptionPlan.FREE:      # Cohérent, sûr

from enum import Enum


# ==============================================================================
# 💳 SUBSCRIPTION PLAN - Plans d'abonnement des tenants
# ==============================================================================

class SubscriptionPlan(str, Enum):
    """
    Plans d'abonnement pour les tenants
    
    🎯 Utilisé dans : Tenant.subscription_plan
    
    📊 Hiérarchie des plans (du moins cher au plus cher) :
    FREE < STARTER < PROFESSIONAL < ENTERPRISE
    
    💡 Chaque plan a des limites différentes :
    - FREE : Limité (ex: 10 documents max, 2 users)
    - STARTER : Petit plan payant (ex: 100 documents, 10 users)
    - PROFESSIONAL : Plan moyen (ex: 1000 documents, 50 users)
    - ENTERPRISE : Illimité avec toutes les fonctionnalités
    """
    FREE = "free"                       # 🆓 Plan gratuit (limité)
    STARTER = "starter"                 # 💵 Petit plan payant
    PROFESSIONAL = "professional"       # 💼 Plan moyen (fonctionnalités avancées)
    ENTERPRISE = "enterprise"           # 🏢 Plan premium (tout inclus)


# 💻 USAGE DANS LE CODE :
# 
# # Création d'un tenant avec plan gratuit
# tenant = Tenant(
#     name="Startup Inc",
#     subscription_plan=SubscriptionPlan.FREE
# )
#
# # Vérification du plan
# if tenant.subscription_plan == SubscriptionPlan.ENTERPRISE:
#     enable_advanced_features()
#
# # Limites par plan (exemple)
# PLAN_LIMITS = {
#     SubscriptionPlan.FREE: {"max_documents": 10, "max_users": 2},
#     SubscriptionPlan.STARTER: {"max_documents": 100, "max_users": 10},
#     SubscriptionPlan.PROFESSIONAL: {"max_documents": 1000, "max_users": 50},
#     SubscriptionPlan.ENTERPRISE: {"max_documents": -1, "max_users": -1}  # -1 = illimité
# }


# ==============================================================================
# 📄 DOCUMENT STATUS - Statut de traitement des documents
# ==============================================================================

class DocumentStatus(str, Enum):
    """
    Statuts pour les documents uploadés
    
    🎯 Utilisé dans : Document.status
    
    🔄 WORKFLOW SIMPLIFIÉ :
    1. UPLOADED → Document uploadé avec succès
    2. READY → Document validé et prêt à être utilisé
    3. ERROR → Erreur lors de l'upload ou validation
    
    💡 Permet de tracker l'état du document
    """
    UPLOADED = "uploaded"               # ⬆️ Document uploadé avec succès
                                        # → Fichier stocké, métadonnées sauvegardées
    
    READY = "ready"                     # ✅ Document validé et prêt
                                        # → Peut être consulté, téléchargé
                                        # → Visible dans l'interface
    
    ERROR = "error"                     # ❌ Erreur lors du traitement
                                        # → Fichier corrompu, format non supporté
                                        # → Nécessite intervention ou réessai


# 💻 USAGE DANS LE CODE :
#
# # Après upload d'un document
# document = Document(
#     filename="appel_offre.pdf",
#     status=DocumentStatus.UPLOADED
# )
# db.add(document)
# db.commit()
#
# # Validation du document
# if validate_document(document):
#     document.status = DocumentStatus.READY
# else:
#     document.status = DocumentStatus.ERROR
# db.commit()
#
# # Dans l'API
# if document.status == DocumentStatus.READY:
#     return {"message": "Document disponible", "can_download": True}
# elif document.status == DocumentStatus.ERROR:
#     return {"message": "Erreur lors du traitement", "can_download": False}


# ==============================================================================
# 🚫 LOGIN FAILURE REASON - Raisons d'échec de connexion
# ==============================================================================

class LoginFailureReason(str, Enum):
    """
    Raisons d'échec de connexion
    
    🎯 Utilisé dans : LoginAttempt.failure_reason
    
    🔐 SÉCURITÉ :
    → Permet de tracker POURQUOI une connexion a échoué
    → Utile pour détecter les attaques (brute force, énumération)
    → Permet d'améliorer les messages d'erreur pour l'utilisateur
    
    ⚠️ ATTENTION : Ne jamais révéler la raison exacte à l'utilisateur !
    → "Email ou mot de passe incorrect" (générique)
    → Pas "Cet email n'existe pas" (révèle l'existence du compte)
    """
    BAD_PASSWORD = "bad_password"               # 🔑 Mot de passe incorrect
                                                 # → Email correct, mauvais mot de passe
                                                 # → Potentielle attaque par force brute
    
    USER_NOT_FOUND = "user_not_found"           # 👤 Utilisateur inexistant
                                                 # → Email n'existe pas dans la base
                                                 # → Potentielle énumération d'emails
    
    ACCOUNT_INACTIVE = "account_inactive"       # 🔴 Compte désactivé
                                                 # → User existe mais is_active = False
                                                 # → Peut informer l'user de contacter l'admin
    
    ACCOUNT_DELETED = "account_deleted"         # 🗑️ Compte supprimé (soft-delete)
                                                 # → User existe mais is_deleted = True
                                                 # → Peut proposer de restaurer le compte
    
    TOO_MANY_ATTEMPTS = "too_many_attempts"     # 🚨 Trop de tentatives échouées
                                                 # → Protection contre brute force
                                                 # → Bloquer temporairement (5-15 min)


# 💻 USAGE DANS LE CODE :
#
# # Dans la route de login
# @app.post("/login")
# def login(email: str, password: str, db: Session):
#     # Vérifier le nombre de tentatives récentes
#     recent_attempts = db.query(LoginAttempt).filter(
#         LoginAttempt.email == email,
#         LoginAttempt.created_at > datetime.now() - timedelta(minutes=15)
#     ).count()
#     
#     if recent_attempts >= 5:
#         log_attempt(email, success=False, reason=LoginFailureReason.TOO_MANY_ATTEMPTS)
#         raise HTTPException(429, "Trop de tentatives, réessayez dans 15 minutes")
#     
#     user = db.query(User).filter(User.email == email).first()
#     
#     if not user:
#         log_attempt(email, success=False, reason=LoginFailureReason.USER_NOT_FOUND)
#         raise HTTPException(401, "Email ou mot de passe incorrect")  # Message générique !
#     
#     if user.is_deleted:
#         log_attempt(email, success=False, reason=LoginFailureReason.ACCOUNT_DELETED)
#         raise HTTPException(403, "Ce compte a été supprimé")
#     
#     if not user.is_active:
#         log_attempt(email, success=False, reason=LoginFailureReason.ACCOUNT_INACTIVE)
#         raise HTTPException(403, "Compte désactivé, contactez votre administrateur")
#     
#     if not verify_password(password, user.hashed_password):
#         log_attempt(email, success=False, reason=LoginFailureReason.BAD_PASSWORD)
#         raise HTTPException(401, "Email ou mot de passe incorrect")  # Message générique !
#     
#     # Login réussi
#     log_attempt(email, success=True)
#     return create_jwt_token(user)


# ==============================================================================
# 📝 AUDIT ACTION - Actions loggées dans l'audit trail
# ==============================================================================

class AuditAction(str, Enum):
    """
    Actions loggées dans l'audit trail — noun.verb convention
    
    🎯 Utilisé dans : AuditLog.action
    
    📊 Permet de tracer QUI a fait QUOI et QUAND
    → Conformité RGPD (traçabilité)
    → Investigation en cas d'incident
    → Analytique (qui utilise quoi ?)
    
    📝 Naming Convention: noun.verb (e.g., "user.created", "session.started")
    """
    
    # ═══════════════════════════════════════════════════════════════════════
    # 🔓 SESSION ACTIONS
    # ═══════════════════════════════════════════════════════════════════════
    SESSION_STARTED = "session.started"            # Login successful
    SESSION_ENDED = "session.ended"                # Logout
    SESSION_FAILED = "session.failed"              # Login failed
    SESSION_REFRESHED = "session.refreshed"        # Token refresh
    SESSION_SUSPICIOUS = "session.suspicious"      # Security alert (token theft, etc.)
    
    # ═══════════════════════════════════════════════════════════════════════
    # 📄 DOCUMENT ACTIONS
    # ═══════════════════════════════════════════════════════════════════════
    DOCUMENT_CREATED = "document.created"          # Document uploaded/created
    DOCUMENT_UPDATED = "document.updated"          # Document metadata updated
    DOCUMENT_DELETED = "document.deleted"          # Document deleted
    DOCUMENT_DOWNLOADED = "document.downloaded"    # Document download link generated
    
    # ═══════════════════════════════════════════════════════════════════════
    # 👤 USER ACTIONS
    # ═══════════════════════════════════════════════════════════════════════
    USER_CREATED = "user.created"                  # New user created
    USER_UPDATED = "user.updated"                  # User profile/settings updated
    USER_DELETED = "user.deleted"                  # User deleted/deactivated
    
    # ═══════════════════════════════════════════════════════════════════════
    # 🎭 ROLE ACTIONS
    # ═══════════════════════════════════════════════════════════════════════
    ROLE_CREATED = "role.created"                  # New role created
    ROLE_ASSIGNED = "role.assigned"                # Role assigned to user (especially admin roles)
    
    # ═══════════════════════════════════════════════════════════════════════
    # 🔐 2FA/TOTP ACTIONS
    # ═══════════════════════════════════════════════════════════════════════
    TOTP_ENABLED = "totp.enabled"                  # 2FA enabled (setup completed)
    TOTP_VERIFIED = "totp.verified"                # 2FA code verification attempt
    TOTP_DISABLED = "totp.disabled"                # 2FA disabled
    
    # ═══════════════════════════════════════════════════════════════════════
    # 🔑 API KEY ACTIONS
    # ═══════════════════════════════════════════════════════════════════════
    API_KEY_CREATED = "api_key.created"            # New API key created
    API_KEY_REVOKED = "api_key.revoked"            # API key revoked
    
    # ═══════════════════════════════════════════════════════════════════════
    # 📦 LEGACY (for backward compatibility, deprecated)
    # ═══════════════════════════════════════════════════════════════════════
    CREATE = "create"                              # ⚠️ DEPRECATED: use resource.created instead
    READ = "read"                                  # ⚠️ DEPRECATED: use resource.downloaded instead
    UPDATE = "update"                              # ⚠️ DEPRECATED: use resource.updated instead
    DELETE = "delete"                              # ⚠️ DEPRECATED: use resource.deleted instead
    LOGIN = "login"                                # ⚠️ DEPRECATED: use session.started instead
    LOGOUT = "logout"                              # ⚠️ DEPRECATED: use session.ended instead
    LOGIN_FAILED = "login_failed"                  # ⚠️ DEPRECATED: use session.failed instead


# 💻 USAGE DANS LE CODE :
#
# # Helper pour logger les actions
# def log_audit(user_id, action, resource_type, resource_id, details=None):
#     log = AuditLog(
#         tenant_id=current_tenant_id,
#         user_id=user_id,
#         action=action,
#         resource_type=resource_type,
#         resource_id=resource_id,
#         status=AuditStatus.SUCCESS,
#         details=details or {}
#     )
#     db.add(log)
#     db.commit()
#
# # Exemples d'utilisation
# log_audit(user.id, AuditAction.CREATE, AuditResourceType.DOCUMENT, doc.id)
# log_audit(user.id, AuditAction.UPDATE, AuditResourceType.USER, other_user.id, 
#           details={"changed_fields": ["email", "full_name"]})
# log_audit(user.id, AuditAction.DELETE, AuditResourceType.ROLE, role.id)


# ==============================================================================
# 📦 AUDIT RESOURCE TYPE - Types de ressources loggées
# ==============================================================================

class AuditResourceType(str, Enum):
    """
    Types de ressources loggées dans l'audit trail
    
    🎯 Utilisé dans : AuditLog.resource_type
    
    💡 Permet de savoir SUR QUEL TYPE de ressource l'action a été effectuée
    """
    USER = "user"                           # 👤 Utilisateur
    ROLE = "role"                           # 🎭 Rôle
    DOCUMENT = "document"                   # 📄 Document uploadé
    TENANT = "tenant"                       # 🏢 Tenant/organisation
    AUTH_SESSION = "auth_session"           # 🔑 Session d'authentification


# 💻 USAGE DANS LE CODE :
#
# # Logger la création d'un document
# log = AuditLog(
#     action=AuditAction.CREATE,
#     resource_type=AuditResourceType.DOCUMENT,
#     resource_id=document.id
# )
#
# # Requête : Trouver toutes les actions sur les documents
# document_logs = db.query(AuditLog).filter(
#     AuditLog.resource_type == AuditResourceType.DOCUMENT
# ).all()


# ==============================================================================
# ✅ AUDIT STATUS - Statut des actions auditées
# ==============================================================================

class AuditStatus(str, Enum):
    """
    Statut des actions auditées
    
    🎯 Utilisé dans : AuditLog.status
    
    💡 Permet de savoir si l'action a RÉUSSI ou ÉCHOUÉ
    → Important pour l'investigation d'incidents
    """
    SUCCESS = "success"                 # ✅ Action réussie
                                        # → L'action s'est déroulée correctement
    
    FAILURE = "failure"                 # ❌ Action échouée
                                        # → Erreur lors de l'action


# 💻 USAGE DANS LE CODE :
#
# # Exemple avec try/catch
# try:
#     # Tenter de supprimer un document
#     db.delete(document)
#     db.commit()
#     
#     # Logger le succès
#     log_audit(
#         user.id, 
#         AuditAction.DELETE, 
#         AuditResourceType.DOCUMENT, 
#         document.id,
#         status=AuditStatus.SUCCESS
#     )
# except Exception as e:
#     # Logger l'échec
#     log_audit(
#         user.id, 
#         AuditAction.DELETE, 
#         AuditResourceType.DOCUMENT, 
#         document.id,
#         status=AuditStatus.FAILURE,
#         details={"error": str(e)}
#     )
#     raise


# ==============================================================================
# 📚 RÉSUMÉ RAPIDE
# ==============================================================================
#
# 🎯 POURQUOI DES ENUMS ?
# → Évite les erreurs de typage ("complet" vs "completed")
# → Autocomplétion dans l'IDE (gain de temps)
# → Documentation claire des valeurs possibles
# → Un seul endroit à modifier si on change une valeur
#
# 📋 ENUMS DÉFINIES :
#
# 1️⃣ SubscriptionPlan : Plans d'abonnement
#    → FREE, STARTER, PROFESSIONAL, ENTERPRISE
#
# 2️⃣ DocumentStatus : Statut des documents
#    → UPLOADED, READY, ERROR
#
# 3️⃣ LoginFailureReason : Pourquoi le login a échoué
#    → BAD_PASSWORD, USER_NOT_FOUND, ACCOUNT_INACTIVE, ACCOUNT_DELETED, TOO_MANY_ATTEMPTS
#
# 4️⃣ AuditAction : Quelle action a été effectuée
#    → CREATE, READ, UPDATE, DELETE, LOGIN, LOGOUT, LOGIN_FAILED
#
# 5️⃣ AuditResourceType : Sur quel type de ressource
#    → USER, ROLE, DOCUMENT, TENANT, AUTH_SESSION
#
# 6️⃣ AuditStatus : L'action a-t-elle réussi ?
#    → SUCCESS, FAILURE
#
# 💻 UTILISATION TYPIQUE :
# document.status = DocumentStatus.READY  # Type-safe, autocomplétion
# if user.plan == SubscriptionPlan.ENTERPRISE:  # Lisible, cohérent
# log_audit(user, AuditAction.CREATE, AuditResourceType.DOCUMENT, doc.id)
#
# ==============================================================================