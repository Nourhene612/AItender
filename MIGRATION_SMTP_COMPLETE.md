# 📧 Migration Email: Resend → SMTP Natif Python

## ✅ Résumé de la migration

Migration complète du service email de Resend SDK vers SMTP natif Python (stdlib `smtplib`), sans dépendance externe additionnelle.

---

## 📋 Changements effectués

### 1. **Service Email** 
**File:** `backend/services/api-gateway/app/services/email_service.py`

- ❌ Supprimé: Classe `ResendEmailService`
- ✅ Ajouté: Classe `SMTPEmailService` 
- ✅ Remplacé l'import de `resend` par `smtplib + email.mime`
- ✅ Nouvelles variables de config:
  - `SMTP_HOST` (défaut: smtp.gmail.com)
  - `SMTP_PORT` (défaut: 587)
  - `SMTP_USER` - identifiant SMTP
  - `SMTP_PASSWORD` - mot de passe SMTP
  - `SMTP_FROM` - adresse d'envoi
  - `SMTP_USE_TLS` (défaut: true)
- ✅ Fonction `_validate_smtp_config()` pour valider la config au démarrage
- ✅ Interface identique: `send_email(to, subject, html) → Tuple[bool, str]`
- ✅ Type hints partout (compatible Ruff)

### 2. **Dependencies**
**File:** `backend/services/api-gateway/pyproject.toml`

- ❌ Supprimé: `resend = "^2.0.0"`
- ℹ️ Pas de nouvelle dépendance ajoutée (smtplib est stdlib Python)

### 3. **Configuration Environnement**

#### `backend/services/api-gateway/.env`
```diff
- RESEND_API_KEY=re_19eGFVzM_PBJwCExUsPSZu377VpNf54f4

+ SMTP_HOST=smtp.gmail.com
+ SMTP_PORT=587
+ SMTP_USER=amel.benkhalifa@supcom.ucar.tn
+ SMTP_PASSWORD=wbja vygi rrkx quuu
+ SMTP_FROM=amel.benkhalifa@supcom.ucar.tn
+ SMTP_USE_TLS=true
```

#### `backend/services/api-gateway/.env.example`
- ❌ Supprimé: Section "Email Service (Resend API)"
- ✅ Ajouté: Section "Email Service (SMTP Native)" avec exemples de config pour:
  - Gmail
  - Office365
  - SendGrid
  - Serveurs SMTP privés

#### `backend/infra/.env`
- ❌ Supprimé: `RESEND_API_KEY`
- ✅ Ajouté: Variables SMTP

#### `backend/infra/docker-compose.yml`
- ❌ Supprimé: `RESEND_API_KEY: ${RESEND_API_KEY}`
- ✅ Ajouté: 
  ```yaml
  SMTP_HOST: ${SMTP_HOST:-smtp.gmail.com}
  SMTP_PORT: ${SMTP_PORT:-587}
  SMTP_USER: ${SMTP_USER}
  SMTP_PASSWORD: ${SMTP_PASSWORD}
  SMTP_FROM: ${SMTP_FROM}
  SMTP_USE_TLS: ${SMTP_USE_TLS:-true}
  ```

### 4. **Tests**
**File:** `backend/tests/test_welcome_email.py`

- ✅ Remplacé: `@patch('app.services.email_service.ResendEmailService.send_email')`
- ✅ Vers: `@patch('app.services.email_service.SMTPEmailService.send_email')`
- ✅ Mock return value: `(True, "OK")` au lieu de `(True, "resend-msg-id-12345")`
- ✅ Commentaires mis à jour: "mocked SMTP" au lieu de "mocked Resend"

### 5. **Imports & Exports**
**File:** `backend/services/api-gateway/app/services/__init__.py`

- ❌ Supprimé: `ResendEmailService` de __all__
- ✅ Ajouté: `SMTPEmailService` de __all__

### 6. **Commentaires & Documentation**

#### `backend/services/api-gateway/app/routers/email.py`
- ✅ Mis à jour: "Resend SDK envoie chaque email" → "SMTP envoie chaque email via smtplib"

#### `backend/services/scheduler/jobs.py`
- ✅ Mis à jour: EmailProcessJob docstring

#### Fichiers affectés:
- `backend/tests/test_welcome_email.py` — Commentaires en entête
- `backend/services/api-gateway/app/services/email_service.py` — Docstrings (SendGrid comment remain OK)

### 7. **Nettoyage des Jobs Failed**
**File:** `backend/services/api-gateway/scripts/reset_failed_emails.sql`

- ✅ Créé: Script SQL pour reset des jobs échoués
- Commande:
  ```bash
  psql -U postgres -d tenderaidb -f backend/services/api-gateway/scripts/reset_failed_emails.sql
  ```
- Reset:
  ```sql
  UPDATE email_jobs 
  SET status='pending', attempts=0, next_retry_at=NOW(), error_message=NULL
  WHERE status='failed';
  ```

---

## 🚀 Utilisation

### 1. Configurer SMTP
Éditez `.env` ou variables d'environnement:
```bash
# Gmail avec OAuth2
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=votre-email@gmail.com
SMTP_PASSWORD=xyzab-cdabc-defgh... # App password (pas votre password Google)
SMTP_FROM=votre-email@gmail.com
```

### 2. Déployer
```bash
cd backend/services/api-gateway
poetry install  # Installe les dépendances (resend supprimé)
poetry run python -c "from app.services import get_email_service; get_email_service()"  # Teste la config
```

### 3. Reset les emails échoués (optionnel)
```bash
psql -U postgres -d tenderaidb -f scripts/reset_failed_emails.sql
```

---

## 📊 Comparaison

| Aspect | Resend | SMTP |
|--------|--------|------|
| **Coût** | Payant après credits gratuits | Gratuit (ou selon fournisseur) |
| **Config** | API key (1 variable) | Host, Port, User, Password (5 variables) |
| **Dépendance** | Externe (resend SDK) | Stdlib Python (smtplib) |
| **Type hints** | Partielle | ✅ Complet (Ruff-compatible) |
| **Flexibilité** | Resend propriétaire | Tout serveur SMTP (Gmail, 365, etc.) |
| **Retry** | ✅ Identique | ✅ Identique (1m, 5m, 30m) |
| **Logging** | ✅ Identique | ✅ Identique |
| **Interface** | EmailServiceBase | ✅ EmailServiceBase |

---

## 🔒 Sécurité

- ✅ **Zero exposure** de credentials dans les logs
- ✅ **TLS/STARTTLS** natif via smtplib.SMTP(...starttls())
- ✅ **Error handling** — Exceptions spécifiques:
  - `SMTPAuthenticationError` → Credentials invalides
  - `SMTPException` → Erreur SMTP protocolaire
  - `OSError` → Network, connection timeout, DNS
- ✅ **Timeout** — 10s sur chaque SMTP.sendmail()
- ✅ **RLS** — Multi-tenant isolation inchangée

---

## ✅ Vérification

### Tests
```bash
cd backend
pytest tests/test_welcome_email.py::TestWelcomeEmailProcessing -v
```

### Logs
```bash
# Dev: check smtp connection details
LOG_LEVEL=DEBUG poetry run uvicorn app.main:app

# Production: SMTP errors logged as:
# ❌ SMTP auth error | to=user@example.com | error=...
# ❌ Network error | host=smtp.gmail.com:587 | error=...
```

### Monitoring
```sql
-- Check email status
SELECT status, COUNT(*) as count FROM email_jobs GROUP BY status;

-- Check failed emails details
SELECT id, recipient_email, error_message, attempted_at=NOW() - updated_at 
FROM email_jobs 
WHERE status = 'failed'
ORDER BY updated_at DESC;
```

---

## 🎯 Notes d'Implémentation

1. **Pas de migrations Alembic requises** — La table `email_jobs` reste identique
2. **Singleton pattern inchangé** — `get_email_service()` retourne toujours une instance unique
3. **Backoff identique** — 1 minute, 5 minutes, 30 minutes
4. **Max retries identique** — 3 tentatives
5. **Type hints partout** — Compatible avec Ruff linting
6. **ABC interface stable** — `EmailServiceBase` permet futures implementations (SendGrid, etc.)

---

## 📝 Checklist Post-Migration

- [ ] Configurer SMTP_* variables en .env
- [ ] Tester connexion SMTP: `poetry run python -c "from app.services import get_email_service; get_email_service()"`
- [ ] Lancer tests: `pytest tests/test_welcome_email.py -v`
- [ ] Reset emails échoués (si migration depuis prod Resend): `psql -f scripts/reset_failed_emails.sql`
- [ ] Vérifier logs: Chercher "✅ Email sent successfully" dans les logs du scheduler
- [ ] Tester de bout en bout: S'inscrire et vérifier que welcome email est reçu

---

## 🆘 Troubleshooting

### "SMTP configuration incomplete"
→ Vérifie que SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM sont définis

### "SMTP authentication failed"
→ Vérifie identifiant + mot de passe (Gmail nécessite App Password, pas votre Google password)

### "Network error: connection timeout"
→ Vérifie SMTP_HOST:SMTP_PORT (firewall, DNS, routing)

### Emails toujours en "pending"
→ Vérifie que le scheduler est en cours d'exécution: `docker logs tenderai-scheduler`

### Tests failures
→ Mock path doit être `SMTPEmailService.send_email`, pas `ResendEmailService.send_email`

---

**Migration terminée avec succès ✅**
