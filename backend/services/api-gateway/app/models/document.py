# ==============================================================================
# MODEL: DOCUMENT - 📄 Appels d'offres (RFP) et documents d'entreprise
# ==============================================================================
#
# 🎯 RÔLE CENTRAL :
# Représente les documents uploadés par les utilisateurs (appels d'offres, RFP, etc.)
# C'est le cœur de votre système : tout tourne autour du traitement de ces documents
#
# 🔄 WORKFLOW DE TRAITEMENT :
# 1. Upload → status = UPLOADED
# 2. Extraction de texte → status = PROCESSING (à ajouter si nécessaire)
# 3. Découpage en fragments/textes (optionnel) pour recherche textuelle ou affichage
# 4. Analyse (règles métier ou outils externes) → rapport de conformité (optionnel)
# 5. Finalisation → status = READY (ou ERROR si erreur)

from uuid import uuid4
from sqlalchemy import Column, String, Integer, ForeignKey, Boolean, TIMESTAMP
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from .base import TenantModel  # ⚠️ TenantModel car chaque document appartient à un tenant
from .enums import DocumentStatus


class Document(TenantModel):  # 🏗️ Hérite de TenantModel → aura tenant_id, created_at, updated_at
    """
    Modèle Document - Appels d'offres (RFP) et documents d'entreprise
    
    🎯 IMPORTANCE DANS LE SYSTÈME :
    - Visible dans le dashboard utilisateur (liste des documents uploadés)
    - Processing async: extraction texte → chunks → embeddings → analyse conformité
    - Workflow complet: uploaded → processing → ready (ou error si erreur)
    
    🔄 WORKFLOW DÉTAILLÉ :
    1. User uploads file via API → DocumentCreate → status=UPLOADED
    2. Background task (Celery/RQ) : 
       - Extrait le texte du PDF/document
       - Crée des chunks (morceaux de texte de ~500 tokens)
       - Stocke les chunks dans la table Chunk
     3. (Embeddings step removed in this deployment)
         - If needed, generate embeddings externally and store them in a
            dedicated vector store (e.g., Pinecone, Milvus) rather than in the DB.
    4. Generate compliance report : 
       - Analyse LLM du document vs critères de conformité
       - Génère un rapport de conformité (ComplianceReport)
    5. Update status → READY (ou ERROR si erreur)
    
    📊 DASHBOARD :
    → Liste des documents avec statut, nom, date, taille
    → Permet de voir les documents en cours de traitement
    → Accès aux chunks et rapports de conformité générés(TODO)
    
    🔑 Champs principaux:
    - id: UUID unique du document
    - tenant_id: Tenant propriétaire (isolation multi-tenant)
    - uploaded_by: Qui a uploadé le fichier ?
    - created_by: Qui a créé l'entrée en DB (peut différer si admin upload pour un user)
    - updated_by: Dernière personne à avoir modifié
    - filename: Nom original du fichier (ex: "appel_offre_2026.pdf")
    - storage_path: Chemin S3/MinIO (NE JAMAIS exposer au client pour sécurité)
    - file_size: Taille en bytes (pour quotas et affichage)
    - mime_type: Type MIME (application/pdf, text/plain, etc.)
    - language: Langue du document (fr, en, ar) pour NLP/stemming
    - status: État du traitement (UPLOADED, PROCESSING, READY, ERROR)
    - is_deleted: Soft-delete (suppression logique)
    """
    
    __tablename__ = "documents"  # 📊 Table PostgreSQL
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),                 # Type UUID
        primary_key=True,                   # 🔑 Clé primaire
        default=uuid4,                      # 🎲 Génération automatique
        comment="Document UUID"
    )
    
    # `tenant_id` est fourni par `TenantModel` (hérité) — utilisé pour RLS et isolation
    
    # ==========================================================================
    # 👥 TRACKING - Qui a fait quoi ?
    # ==========================================================================
    # 💡 Tracking granulaire pour audit et traçabilité
    
    uploaded_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),    # 🔗 Lien vers users
                                                         # SET NULL = si user supprimé → uploaded_by = NULL
        nullable=True,                                   # ✅ OPTIONNEL (peut être NULL)
        comment="User qui a uploadé le document"
    )
    # 📤 QUI A UPLOADÉ ?
    # → Utilisateur qui a fait l'upload via l'interface
    # → Important pour l'audit (qui a uploadé quoi ?)
    # → Peut être NULL si user supprimé (SET NULL)
    
    created_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        comment="User créateur (peut être différent d'uploader si admin)"
    )
    # 👤 QUI A CRÉÉ L'ENTRÉE EN DB ?
    # → Peut différer d'uploaded_by dans certains cas :
    #   - Admin upload un document pour un autre user
    #   - Import en masse par un script (created_by = admin, uploaded_by = NULL)
    #   - Migration de données anciennes
    
    updated_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        comment="Dernier user à modifier le document"
    )
    # ✏️ DERNIÈRE MODIFICATION PAR ?
    # → Qui a fait la dernière modification des métadonnées ?
    # → Peut être différent d'uploaded_by (ex: admin renomme le fichier)
    # → Mis à jour à chaque UPDATE du document
    
    # 💡 POURQUOI TROIS CHAMPS DIFFÉRENTS ?
    # → Traçabilité complète : on sait qui a uploadé, qui a créé, qui a modifié
    # → Audit trail : investigation en cas de problème
    # → Conformité RGPD : traçabilité des actions
    
    # ==========================================================================
    # 📂 FILE INFO - Informations sur le fichier
    # ==========================================================================
    
    filename = Column(
        String(255),                        # Limité à 255 caractères
        nullable=False,                     # OBLIGATOIRE (doit avoir un nom)
        comment="Nom original du fichier (appel_d_offre_2026.pdf)"
    )
    # 📝 NOM ORIGINAL DU FICHIER :
    # → Conserve le nom original uploadé par l'utilisateur
    # → Exemples : "appel_offre_ministere_2026.pdf", "RFP_project_alpha.docx"
    # → Affiché dans l'UI (liste des documents)
    # → Ne contient PAS le chemin complet (juste le nom)
    
    storage_path = Column(
        String(500),                        # Chemin long (S3/MinIO paths peuvent être longs)
        nullable=False,                     # OBLIGATOIRE (doit être stocké quelque part)
        comment="S3/cloud path (ne pas exposer directement au client)"
    )
    # 🗄️ CHEMIN DE STOCKAGE CLOUD :
    # → Chemin S3/MinIO où le fichier est réellement stocké
    # → Exemples : 
    #   - "s3://tenderai-bucket/tenants/123e4567-e89b/documents/456f7890-a12b.pdf"
    #   - "/mnt/storage/tenants/tenant_uuid/docs/doc_uuid.pdf"
    #
    # 🔐 SÉCURITÉ CRITIQUE :
    # → NE JAMAIS exposer ce chemin au client (API responses)
    # → Utiliser des signed URLs temporaires pour téléchargement
    # → Le client ne doit JAMAIS connaître la structure de stockage
    #
    # 💻 USAGE TYPIQUE :
    # # Dans la response API, JAMAIS renvoyer storage_path
    # class DocumentResponse(BaseModel):
    #     id: UUID
    #     filename: str
    #     # storage_path: str  ❌ JAMAIS !
    #     download_url: str  # ✅ Signed URL temporaire
    #
    # # Génération de signed URL
    # def get_download_url(document):
    #     return s3_client.generate_presigned_url(
    #         'get_object',
    #         Params={'Bucket': 'tenderai-bucket', 'Key': document.storage_path},
    #         ExpiresIn=3600  # 1 heure
    #     )
    
    file_size = Column(
        Integer,                            # Type entier (nombre de bytes)
        nullable=True,                     
        comment="Taille en bytes (pour quotas, affichage)"
    )
    # 📏 TAILLE DU FICHIER :
    # → Stocké en bytes (ex: 2456789 = ~2.4 MB)
    # → Utilisé pour :
    #   - Vérifier les quotas (plan FREE limité à 100 MB total)
    #   - Afficher la taille dans l'UI (convertir en KB/MB/GB)
    #   - Statistiques (taille moyenne des documents uploadés)
    #
    # 💻 AFFICHAGE DANS L'UI :
    # def format_file_size(bytes):
    #     if bytes < 1024:
    #         return f"{bytes} B"
    #     elif bytes < 1024**2:
    #         return f"{bytes/1024:.1f} KB"
    #     elif bytes < 1024**3:
    #         return f"{bytes/1024**2:.1f} MB"
    #     else:
    #         return f"{bytes/1024**3:.1f} GB"
    
    mime_type = Column(
        String(100),
        nullable=True,                     
        comment="MIME type: application/pdf, text/plain, text/html"
    )
    # 📄 TYPE MIME :
    # → Détecté automatiquement lors de l'upload
    # → Exemples :
    #   - "application/pdf" → PDF
    #   - "text/plain" → Fichier texte
    #   - "text/html" → HTML
    #   - "application/vnd.openxmlformats-officedocument.wordprocessingml.document" → DOCX
    #   - "application/msword" → DOC
    #
    # 💡 UTILISATIONS :
    # - Vérifier les types de fichiers acceptés (seulement PDF par exemple)
    # - Choisir le bon extracteur de texte (PDF vs DOCX vs TXT)
    # - Afficher l'icône appropriée dans l'UI
    #
    # 💻 VALIDATION DANS L'API :
    # ALLOWED_MIME_TYPES = ["application/pdf", "text/plain", "application/msword"]
    # if document.mime_type not in ALLOWED_MIME_TYPES:
    #     raise HTTPException(400, "Type de fichier non supporté")
    
    language = Column(
        String(10),
        nullable=True,                      # ✅ OPTIONNEL (détecté automatiquement)
        comment="ISO 639-1: fr, en, ar (pour NLP/stemming)"
    )
    # 🌍 LANGUE DU DOCUMENT :
    # → Code ISO 639-1 (2 lettres)
    # → Exemples : "fr" (français), "en" (anglais), "ar" (arabe)
    #
    # 💡 UTILISATIONS :
    # - Choisir le bon modèle NLP/stemming
    # - Tokenization appropriée (français vs arabe vs chinois)
    # - Recherche sémantique avec le bon modèle d'embedding
    # - Génération de rapports dans la bonne langue
    #
    # 💻 DÉTECTION AUTOMATIQUE :
    # from langdetect import detect
    # document.language = detect(extracted_text)  # "fr", "en", "ar"...

    file_hash = Column(
        String(64),                         # SHA256 = 64 caractères hex
        nullable=True,                      
        comment="SHA256 hash du fichier (détection doublons, intégrité)"
    )
    
    # ==========================================================================
    # ⚙️ PROCESSING - État du traitement
    # ==========================================================================
    
    status = Column(
        String(50),
        nullable=False,                     # OBLIGATOIRE (doit avoir un statut)
        default=DocumentStatus.UPLOADED,    # 🟡 Par défaut = uploadé
        comment="Workflow: uploaded → processing → ready (ou error)"
    )
   
    # ==========================================================================
    # ⚙️ FLEXIBLE CONFIG - Métadonnées personnalisées
    # ==========================================================================
    
    document_metadata = Column(
        "metadata",                        # Nom de la colonne dans la table
        JSONB,                              # Type JSON PostgreSQL (binaire, indexable)
        nullable=False,                     # Ne peut pas être NULL
        default={},                         # Dictionnaire vide par défaut
        server_default="'{}'::jsonb",       # Valeur par défaut au niveau DB
        comment="Custom metadata: encoding, original_size, processing_notes"
    )
   
    
    # ==========================================================================
    # 🗑️ SOFT DELETE - Suppression logique
    # ==========================================================================
    
    is_deleted = Column(
        Boolean,
        nullable=False,                     # OBLIGATOIRE
        default=False,                      # 🟢 Par défaut = non supprimé
        comment="Soft-delete pattern (restorable)"
    )
    
    purge_after = Column(
        TIMESTAMP(timezone=True),
        nullable=True,
        comment="Datetime après lequel le fichier peut être purgé de MinIO (30j après soft-delete)"
    )
    # 📅 PURGE APRÈS :
    # → Set to now + 30 days lors du soft-delete (is_deleted = true)
    # → Permet une période d'audit/recovery de 30 jours
    # → Après cette date, un job APScheduler supprimera le fichier de MinIO
    # → NULL si le document n'est pas supprimé
    
    purged_at = Column(
        TIMESTAMP(timezone=True),
        nullable=True,
        comment="Timestamp quand le fichier a été supprimé de MinIO (hard delete)"
    )
    # 🗑️ PURGÉ À :
    # → Set par le job APScheduler après suppression MinIO
    # → Permet de tracer quand le hard-delete a eu lieu
    # → NULL avant la purge effective
    
    # ==========================================================================
    # 🔗 RELATIONSHIPS - Relations avec les autres tables
    # ==========================================================================
    
    tenant = relationship(
        "Tenant",                           # 🏢 Relation vers le Tenant
        back_populates="documents",         # Bidirectionnel : tenant.documents
        foreign_keys="[Document.tenant_id]" # ✅ String reference pour éviter NameError
    )
    # 📖 Usage : document.tenant → Récupère le tenant propriétaire
    
    uploaded_by_user = relationship(
        "User",                             # 👤 Relation vers le User qui a uploadé
        back_populates="uploaded_documents", # Bidirectionnel : user.uploaded_documents
        foreign_keys="[Document.uploaded_by]" # ✅ String reference
    )
    # 📖 Usage : document.uploaded_by_user → Récupère l'utilisateur qui a uploadé
    # Exemple : print(f"Uploadé par {document.uploaded_by_user.full_name}")
 
# ==============================================================================
# 📚 RÉSUMÉ POUR DÉBUTANT
# ==============================================================================
#
# 📄 DOCUMENT = Un fichier uploadé par un utilisateur (appel d'offres, RFP, etc.)
#
# 🎯 RÔLE DANS LE SYSTÈME :
# - Cœur de l'application : tout tourne autour du traitement des documents
# - Workflow complet : upload → extraction texte → chunks → embeddings → rapport
# - Visible dans le dashboard utilisateur
#
# 🔄 WORKFLOW COMPLET :
# 1. User upload fichier → status = UPLOADED
# 2. Background task extrait texte → status = PROCESSING
# 3. Découpage en chunks → pour RAG (recherche sémantique)
# 4. Génération embeddings → vecteurs pour recherche
# 5. Analyse conformité → génération rapport
# 6. Finalisation → status = READY (ou ERROR)
#
# 🔑 CHAMPS CLÉS :
# - id (UUID) : Identifiant unique
# - tenant_id : À quel tenant appartient-il ?
# - uploaded_by : Qui a uploadé ?
# - filename : Nom original du fichier
# - storage_path : Où est stocké le fichier ? (S3/MinIO, NE PAS exposer)
# - file_size : Taille en bytes (quotas, affichage)
# - mime_type : Type de fichier (PDF, DOCX, etc.)
# - language : Langue du document (fr, en, ar...)
# - status : État du traitement (UPLOADED, PROCESSING, READY, ERROR)
# - is_deleted : Supprimé logiquement ?
#
# 🔗 POSSÈDE :
# - tenant : Le tenant propriétaire
# - uploaded_by_user : L'utilisateur qui a uploadé
# - chunks : Morceaux de texte pour le RAG (liste)
# - compliance_report : Rapport de conformité (objet unique)
#
# 🔐 SÉCURITÉ :
# - storage_path NE JAMAIS exposer au client (signed URLs seulement)
# - Soft-delete pour garder l'historique
# - Tracking complet (uploaded_by, created_by, updated_by)
#
# 💡 EXEMPLE CONCRET :
# Document(
#     filename="appel_offre_ministere_2026.pdf",
#     storage_path="s3://bucket/tenants/123.../docs/456.pdf",
#     file_size=2456789,  # ~2.4 MB
#     mime_type="application/pdf",
#     language="fr",
#     status=DocumentStatus.READY,
#     tenant_id="<uuid tenant>",
#     uploaded_by="<uuid user>",
#     is_deleted=False,
#     metadata={
#         "num_chunks": 150,
#         "processing_time_seconds": 12.5,
#         "document_type": "RFP",
#         "deadline": "2026-03-15"
#     }
# )
#
# ==============================================================================