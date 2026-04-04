## TenderAI — Mandatory Tech Stack (DO NOT DEVIATE)

You are working on TenderAI, a B2B SaaS platform. Every file you create or modify MUST strictly follow this stack. Never introduce alternatives, newer versions, or different libraries without explicit approval.

### Frontend
- Next.js 14 + TypeScript (App Router, RSC, SSR)

### Backend / API
- FastAPI 0.115.0 — ASGI async, Pydantic v2, OpenAPI
- Python 3.11+ — type hints everywhere, no exceptions

### Data & Search
- PostgreSQL 15+ — RLS enforced, pgvector (HNSW), FTS with GIN index
- pgvector 0.5.0+ — embeddings stored as 1024-dim vectors, HNSW index only
- Redis 7.0+ — cache, rate limiting, session store, embedding cache
- Alembic 1.12+ — ALL schema changes via migration files, never raw ALTER

### AI / NLP / ML
- LLM primary: OpenAI GPT-4 Turbo (gpt-4-turbo-preview) — RAG, summarization, compliance
- LLM fallback: Anthropic Claude 3 (claude-3-opus) — 200K context window
- Embeddings: bge-m3 (latest) — 1024-dim, multilingual
- NLP: spaCy 3.7+ + HuggingFace transformers — NER, text processing
- OCR: PaddleOCR + Tesseract — FR/AR/EN, layout-aware extraction
- Document generation: python-docx + WeasyPrint — DOCX templates → PDF

### Messaging & Scheduling
- RabbitMQ 3.12+ — AMQP, durable queues. NO Kafka, NO SQS.
- APScheduler 3.10+ — cron jobs. NO Celery, NO Dramatiq.

### Storage
- MinIO / AWS S3 (S3-compatible) — object storage with tenant isolation

### Security & Auth
- JWT: EdDSA Ed25519 (NSA Suite B, 256-bit). NO HS256, NO RS256.
- Passwords: Argon2id (OWASP). NO bcrypt, NO pbkdf2.
- 2FA: TOTP RFC 6238 (Google Authenticator). NO SMS OTP.
- Secrets: HashiCorp Vault 1.15+ — dynamic credentials, key rotation. NO .env secrets in prod.

### Email
- SendGrid API v3 — transactional emails only. NO SMTP, NO Mailgun.

### Observability
- Metrics: Prometheus + Grafana
- Logs: ELK Stack (Elasticsearch + Logstash + Kibana)
- Errors: Sentry

### Orchestration
- Kubernetes 1.28+ — auto-scaling, self-healing. NO docker swarm in prod.

### DB Migrations
- Alembic 1.12+ — never skip migration files.

---
RULES:
1. Scan the existing codebase BEFORE writing any code.
2. Reuse existing base classes, shared utilities, middleware, and config patterns.
3. Never duplicate services already defined (Redis, RabbitMQ, Vault, etc.).
4. Always match existing naming conventions, folder structure, and router prefix patterns.
5. All new Python code must be fully type-hinted and pass ruff linting.
6. Add a pytest file for every new service or endpoint.
