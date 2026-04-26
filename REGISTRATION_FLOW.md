# FLOW DE REGISTRATION COMPLET

## 📋 Vue d'ensemble

Le endpoint `POST /api/v1/auth/register` traite un flux d'inscription en **8 étapes**, en partant d'une demande d'inscription du frontend jusqu'au retour des tokens JWT et des informations de compte.

---

## 🔄 Flux détaillé

### **ÉTAPE 1 : Validation de l'email (Uniqueness check)**
```
Requête reçue avec: first_name, last_name, email, password, org_name, sector, etc.
                    ↓
Query: SELECT * FROM users WHERE email = ?
                    ↓
Si utilisateur existe → HTTPException 409 Conflict
                    ↓
Sinon → Continuer
```
**Objectif**: Empêcher les comptes en doublon

**Code**: [main.py#L570](main.py#L570)

---

### **ÉTAPE 2 : Créer le Tenant (Organisation)**
```
Créer un nouveau Tenant avec:
 - name: org_name
 - email: register_data.email
 - sector, org_size, country, plan, billing
 - trial_ends_at = now + 14 jours
                    ↓
INSERT INTO tenants (...)
                    ↓
db.flush() → Récupère tenant.id sans committer
```

**Objectif**: Créer l'organisation racine

**Données sauvegardées**:
- Plan de souscription (Avancée par défaut)
- Taille de l'organisation (org_size)
- Secteur d'activité
- Pays
- **Période essai: 14 jours**

**Code**: [main.py#L581](main.py#L581)

---

### **ÉTAPE 3 : Créer l'utilisateur**
```
Créer un nouveau User avec:
 - email: register_data.email
 - full_name: "{first_name} {last_name}"
 - hashed_password: Argon2id(password)
 - tenant_id: tenant.id (FK)
 - is_active: TRUE
                    ↓
INSERT INTO users (...)
                    ↓
db.flush() → Récupère user.id sans committer
```

**Sécurité**:
- Mot de passe hashé avec **Argon2id** (OWASP standard)
- Jamais de mot de passe brut en DB

**Code**: [main.py#L606](main.py#L606)

---

### **ÉTAPE 4 : Créer les tokens JWT**
```
token_data = {
  "sub": user.id (UUID),
  "tenant_id": tenant.id (UUID)
}
                    ↓
CREATE ACCESS TOKEN:
 - Validité: 15 minutes
 - Signé avec EdDSA (Ed25519)
                    ↓
CREATE REFRESH TOKEN:
 - Validité: 7 jours
 - Signé avec EdDSA (Ed25519)
                    ↓
DECODE (sans vérification):
 - ap["jti"] = JTI du access token
 - rp["jti"] = JTI du refresh token
```

**Objectif**: Générer tokens de session

**Tokens créés**:
1. **Access Token** (15 min) — Pour authentifier les requêtes API
2. **Refresh Token** (7 jours) — Pour générer un nouveau access token à l'expiration

**Code**: [main.py#L618](main.py#L618)

---

### **ÉTAPE 5 : Créer les sessions en base de données**
```
INSERT INTO auth_sessions (
  user_id: user.id,
  tenant_id: tenant.id,
  jti: ap["jti"],          ← Lien JWT ↔ DB
  token_type: "access",
  user_agent: Browser/App,
  ip_address: Client IP,
  created_at: now,
  expires_at: now + 15 min,
  revoked_at: NULL
)
                    ↓
INSERT INTO auth_sessions (
  jti: rp["jti"],
  token_type: "refresh",
  expires_at: now + 7 jours
)
```

**Objectif**: Tracker les appareils et pouvoir révoquer les tokens

**Avantages**:
- Logout sélectif (révoquer un appareil sans affecter les autres)
- Traçabilité des connexions (IP, User-Agent)
- Revocation de tokens via `revoked_at`

**Code**: [main.py#L642](main.py#L642)

---

### **ÉTAPE 6 : Committer les changements en DB**
```
db.commit() 
           ↓
Toutes les inserts sont persistantes:
 ✅ tenants
 ✅ users  
 ✅ auth_sessions (2 enregistrements)
           ↓
db.refresh(tenant, user)
           ↓
Charger les objets frais depuis la DB
```

**Objectif**: Rendre tout durable (ACID)

**Code**: [main.py#L664](main.py#L664)

---

### **ÉTAPE 7 : Audit Log**
```
log_action(
  action: "user.created",
  resource_type: "user",
  resource_id: user.id,
  status: "success",
  ip_address: register_data.ip,
  user_agent: register_data.user_agent
)
           ↓
INSERT INTO audit_logs (
  SHA-256 chain d'audit,
  timestamp,
  événement
)
```

**Objectif**: Trail immuable de sécurité

**Détails tracés**:
- Qui a créé le compte (user_id)
- Quand (timestamp)
- Depuis où (IP)
- Avec quel navigateur

**Code**: [main.py#L674](main.py#L674)

---

### **ÉTAPE 8 : Envoyer l'email de bienvenue (TODO)**
```
EmailJob avec:
 - Type: WELCOME_EMAIL
 - Destinataire: register_data.email
 - Sujet: "Bienvenue sur TenderAI!"
 - Contenu: Trial info, login URL, etc.
           ↓
[ASYNC via APScheduler toutes les 30s]
 - Resend API envoie l'email
 - Retry si échec (1m, 5m, 30m backoff)
```

**Objectif**: Accueillir l'utilisateur

**Note**: Actuellement en TODO

**Code**: [main.py#L684](main.py#L684)

---

### **ÉTAPE 9 : Répondre au client**
```
Return RegisterResponse {
  access_token: "eyJhbGc...",
  refresh_token: "eyJhbGc...",
  token_type: "bearer",
  expires_in: 900 (secondes),
  user_id: UUID,
  tenant_id: UUID,
  email: string,
  tenant_name: string,
  trial_ends_at: ISO datetime
}
           ↓
HTTP 201 Created
```

**Réponse HTTP**:
- Status: **201 Created**
- Body: Tokens JWT + infos utilisateur/organisation

**Code**: [main.py#L700](main.py#L700)

---

## 🔐 Sécurité en place

| Aspect | Mécanisme |
|--------|-----------|
| **Email uniqueness** | Query DB + 409 Conflict |
| **Password hashing** | Argon2id (OWASP) |
| **Token signing** | EdDSA Ed25519 (asymétrique) |
| **Token revocation** | JTI tracé en DB (auth_sessions) |
| **Session tracking** | IP + User-Agent sauvegardés |
| **Rate limiting** | 5 registrations/IP/hour |
| **Audit trail** | SHA-256 chain immuable |
| **Trial period** | 14 jours auto-calculés |

---

## 📊 Données créées

| Entité | Nombre | Durée de vie |
|--------|--------|--------------|
| Tenant | 1 | ∞ (jusqu'à suppression) |
| User | 1 | ∞ (jusqu'à désactivation) |
| AuthSession | 2 | access: 15 min, refresh: 7 jours |
| AuditLog | 1 | ∞ (immuable) |
| EmailJob | 1 (TODO) | Jusqu'à succès ou 3 échecs |

---

## ⚠️ Points importants

1. **Deux flushes avant commit**
   - `db.flush()` après tenant → récupère tenant.id
   - `db.flush()` après user → récupère user.id
   - Un seul `db.commit()` final → ACID

2. **Pas d'authentification requise**
   - Le endpoint `/api/v1/auth/register` est **public** (pas de `Depends(get_current_user)`)
   - N'importe qui peut créer un compte

3. **Tokens immédiatement valides**
   - Après le POST, le client a les tokens
   - N'a pas besoin de faire un `/login` séparé

4. **Trial automatique**
   - Tous les comptes ont 14 jours gratuits
   - Pas de paiement obligatoire au signup
