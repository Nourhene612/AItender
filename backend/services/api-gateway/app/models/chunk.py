# ==============================================================================
# MODEL: CHUNK - 📝 Fragments de documents pour recherche et traitement
# ==============================================================================
#
# 🎯 RÔLE :
# Représente un fragment/morceau d'un document uploadé
# Utilisé pour recherche textuelle, embeddings, et traitement NLP
#
# 🔄 WORKFLOW :
# 1. Document uploaded → status = UPLOADED
# 2. Background task divise le document en chunks (~500 tokens)
# 3. Chaque chunk stocké avec contenu + métadonnées
# 4. (Optionnel) Embeddings générés pour recherche sémantique
# 5. Chunks indexés pour full-text search
#
# 🔐 SÉCURITÉ :
# - Isolation multi-tenant via tenant_id
# - Soft-delete via is_deleted
# - RLS PostgreSQL filtre automatiquement par tenant_id

from uuid import uuid4
from sqlalchemy import Column, Integer, ForeignKey, Boolean, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from pgvector.sqlalchemy import Vector
from .base import TenantModel


class Chunk(TenantModel):
    """
    Modèle pour les fragments de document (chunks)
    
    🎯 IMPORTANCE DANS LE SYSTÈME :
    - Support pour recherche full-text (FTS)
    - Base pour embeddings sémantiques (optionnel)
    - Utilisé par NLP pipeline pour analyse conformité
    - Indexé pour performances de recherche
    
    📊 PIPELINE :
    1. Document.upload() → DocumentService
    2. DocumentService.process() → BackgroundTask (Celery/RQ)
    3. ExtractText(file) → raw_text
    4. ChunkText(raw_text, size=500tokens) → List[str]
    5. For each chunk: Chunk.create(document_id, chunk_index, content)
    6. (Optional) GenerateEmbeddings(chunks) → Vector(1024)
    
    🔑 Champs principaux:
    - id: UUID unique du chunk
    - tenant_id: Tenant propriétaire (isolation multi-tenant)
    - document_id: Document parent (FK)
    - content: Texte extrait du chunk
    - chunk_index: Position dans le document (0, 1, 2, ...)
    - token_count: Nombre de tokens (approximatif, pour quotas)
    - embedding: Vecteur (1024 dims) pour recherche sémantique (optionnel)
    - metadata: Métadonnées flexibles (encoding, langue détectée, etc.)
    - is_deleted: Soft-delete (si parent document supprimé)
    """
    
    __tablename__ = "chunks"
    
    # ==========================================================================
    # 🆔 IDENTIFICATION
    # ==========================================================================
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
        comment="Identifiant unique du chunk"
    )
    # `tenant_id` vient de TenantModel (hérité)
    # `created_at` vient de TenantModel (hérité)
    
    # ==========================================================================
    # 🔗 RELATIONS
    # ==========================================================================
    
    document_id = Column(
        UUID(as_uuid=True),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        comment="Document parent (contenant ce chunk)"
    )
    # CASCADE = Si document supprimé, le chunk est aussi supprimé
    
    # ==========================================================================
    # 📄 CONTENU
    # ==========================================================================
    
    content = Column(
        Text,
        nullable=False,
        comment="Texte extrait du chunk (~500 tokens, ~2000 caractères)"
    )
    # 💡 STOCKAGE DU CONTENU :
    # → Texte brut du morceau de document
    # → Utilisé pour recherche full-text (FTS)
    # → Jusqu'à ~2000 caractères par chunk (500 tokens en anglais)
    # → Peut être indexé pour performances PostgreSQL FTS
    
    chunk_index = Column(
        Integer,
        nullable=False,
        comment="Position du chunk dans le document (0, 1, 2, ...)"
    )
    # 🔢 INDEX DE POSITION :
    # → 0 = premier chunk
    # → 1 = deuxième chunk
    # → Permet de reconstituer le document original en ordonnant par index
    # → Utile pour affichage avec contexte (prev/next chunk)
    
    # ==========================================================================
    # 📊 MÉTADONNÉES
    # ==========================================================================
    
    token_count = Column(
        Integer,
        nullable=True,
        comment="Nombre de tokens dans le chunk (pour quotas et LLM)"
    )
    # 📈 COMPTAGE DES TOKENS :
    # → Utilisé pour calculs de coût LLM (GPT-4, etc.)
    # → Quota de tokens par tenant (ex: 1M tokens/mois)
    # → Peut être calculé avec tiktoken.encoding_for_model("gpt-4")
    # → NULL si non calculé
    
    custom_metadata = Column(
        "metadata",
        JSONB,
        nullable=True,
        default=dict,
        server_default="'{}'::jsonb",
        comment="Custom metadata: encoding, language_detected, source_format"
    )
    # 🔧 MÉTADONNÉES FLEXIBLES :
    # Exemples :
    # {
    #   "encoding": "utf-8",
    #   "language": "fr",
    #   "source_format": "pdf",
    #   "processing_time_ms": 245,
    #   "confidence": 0.95
    # }
    
    # ==========================================================================
    # 🔬 EMBEDDINGS - Vecteurs pour recherche sémantique
    # ==========================================================================
    
    embedding = Column(
        Vector(dim=1024),
        nullable=True,
        comment="Vecteur d'embedding (1024 dimensions) pour recherche sémantique"
    )
    # 🧠 EMBEDDINGS SÉMANTIQUES :
    # → Vecteur généré par un modèle d'embedding (ex: sentence-transformers)
    # → Permet recherche sémantique: trouver des chunks SIMILAIRES
    # → Utilisé pour RAG (Retrieval Augmented Generation)
    # → NULL si non généré
    # → Peut être indexé avec HNSW ou IVFFlat pour performances
    #
    # Exemples :
    # - Query: "Conditions de paiement" 
    # - Embedding query → chercher les chunks similaires dans la base
    # - Résultat: chunks avec conditions de paiement (même si pas mot exact)
    #
    # 💡 ALTERNATIVE : Stocker embeddings dans Pinecone/Milvus externe
    #    au lieu de PostgreSQL pour scalabilité (pgvector vs vector store)
    
    # ==========================================================================
    # 🗑️ SOFT DELETE
    # ==========================================================================
    
    is_deleted = Column(
        Boolean,
        nullable=False,
        default=False,
        comment="Soft-delete (suppression logique si parent document supprimé)"
    )
    # 🗑️ SUPPRESSION LOGIQUE :
    # → Marqué quand le document parent est soft-deleted
    # → Peut être restauré si le document est restauré
    # → Permet audit trail et recovery
