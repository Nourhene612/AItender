# TenderAI Scheduler Service

Service de planification **indépendant** pour les tâches de fond basé sur **APScheduler**.

## 🎯 Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Scheduler Service (APScheduler)                        │
│  - Tourne indépendamment de l'API Gateway               │
│  - Pas d'import de code api-gateway (seulement HTTP)    │
│  - Communique via endpoint privé authenticated          │
└───────────────┬─────────────────────────────────────────┘
                │ POST /api/v1/internal/scheduler/rotate-keys
                │ Header: X-Scheduler-Secret
                │
┌───────────────┴─────────────────────────────────────────┐
│  API Gateway (FastAPI)                                  │
│  - Endpoint privé: POST /api/v1/...scheduler/rotate-keys│
│  - Contrôle l'accès avec SCHEDULER_SECRET header        │
│  - Effectue la rotation des clés EdDSA                  │
└─────────────────────────────────────────────────────────┘
```

## 📋 Configuration

### Variables d'environnement

```bash
# API Gateway communication
API_GATEWAY_URL=http://api-gateway:8000
API_GATEWAY_SECRET=your-secret-key

# Database (optionnel)
DATABASE_URL=postgresql+psycopg://user:password@host:5432/db

# Redis (optionnel)
REDIS_URL=redis://redis:6379/0

# Logging
LOG_LEVEL=INFO

# Scheduler
SCHEDULER_TIMEZONE=UTC
KEY_ROTATION_SCHEDULE_HOUR=2
KEY_ROTATION_SCHEDULE_MINUTE=0
```

## 🐳 Docker

### Build

```bash
docker build -t tenderai-scheduler .
```

### Run (standalone)

```bash
docker run \
  --env-file .env \
  --network tenderai_net \
  tenderai-scheduler
```

### Docker Compose

Le service est déjà défini dans `backend/infra/docker-compose.yml` :

```bash
cd backend/infra
docker-compose up scheduler --build
```

## 📝 Jobs programmés

### 1. Rotation des clés EdDSA

- **Heure** : Chaque nuit à 2h UTC (configurable)
- **Action** : Appel HTTP à `/api/v1/internal/scheduler/rotate-keys`
- **Résilience** : Retry automatique en cas d'erreur
- **Logging** : Logs JSON structurés

Exemple d'exécution :

```
🔑 Démarrage du job de rotation des clés EdDSA...
📤 Appel HTTP POST : http://api-gateway:8000/api/v1/internal/scheduler/rotate-keys
✅ Rotation des clés EdDSA complétée avec succès
```

## 🔐 Sécurité

### Authentication

L'endpoint privé `/api/v1/internal/scheduler/rotate-keys` est protégé par :

1. **Header secret** : `X-Scheduler-Secret`
2. **Variable d'environnement** : `SCHEDULER_SECRET` (côté API Gateway)

### Bonnes pratiques

- ✅ Ne **jamais** exposer l'endpoint à Internet
- ✅ Utiliser un secret fort et aléatoire en production
- ✅ Changer le secret régulièrement
- ✅ Utiliser HTTPS/TLS en production
- ✅ Isoler le scheduler du réseau public (same Docker network)

## 🛠️ Développement

### Installation

```bash
poetry install
```

### Run (local)

```bash
python -m scheduler.main
```

### Linting & Tests (future)

```bash
poetry run pytest
```

## 📊 Observabilité

### Logs

Tous les logs sont au format JSON pour faciliter le parsing :

```json
{
  "name": "scheduler.jobs",
  "level": "INFO",
  "message": "✅ Rotation des clés EdDSA complétée avec succès"
}
```

### Health Check

Le service expose un fichier `/tmp/scheduler_running` pour Health Check Docker.

## 🔄 Gestion des erreurs

En cas d'erreur :

1. Le scheduler log l'erreur en détail
2. Le job ne bloque pas les autres jobs
3. Retry automatique au prochain cycle
4. Les erreurs de connexion à l'API Gateway sont tracées et loosely handled

Exemple :

```
❌ Erreur inattendue lors du job : Connection refused
⏳ Nouvelle tentative au prochain cycle du scheduler
```

## 📚 Architecture en détail

### Structure

```
scheduler/
├── __init__.py          # Package init
├── main.py              # Point d'entrée, SchedulerService
├── config.py            # Configuration (Pydantic Settings)
├── logger.py            # Logging configuration
├── jobs.py              # Définition des jobs
├── Dockerfile           # Build image
├── pyproject.toml       # Dépendances
├── .env                 # Configuration (local)
└── .env.example         # Template .env
```

### Classes principales

- **SchedulerService** : Orchestrateur principal
  - `setup_jobs()` : Configure tous les jobs
  - `start()` : Démarre le scheduler
  - `stop()` : Arrête gracieux

- **KeyRotationJob** : Job de rotation des clés
  - `run()` : Exécute via HTTP à l'API Gateway

- **Settings** : Configuration centralisée (Pydantic)

## 🚀 Production Checklist

- [ ] Changer `API_GATEWAY_SECRET` (random + fort)
- [ ] Configurer `LOG_LEVEL` selon besoin
- [ ] Ajouter monitoring/alerting sur les jobs échoués
- [ ] Use HTTPS pour API Gateway URL
- [ ] Isoler le scheduler sur une network privée
- [ ] Configurer les limites de ressources Docker (CPU, mémoire)
- [ ] Ajouter un load balancer / reverse proxy
- [ ] Implémenter un backup automatique des clés

## 📞 Support

Pour des questions ou des bugs :
1. Vérifiez les logs du scheduler
2. Vérifiez la connectivité réseau vers l'API Gateway
3. Vérifiez le secret d'authentification
4. Consultez `api-gateway/app/routers/scheduler.py` pour l'endpoint
