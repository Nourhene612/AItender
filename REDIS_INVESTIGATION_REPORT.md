# Redis Implementation Investigation Report

**Date:** April 12, 2026  
**Status:** Investigation Complete (No Modifications Made)

---

## 1. Redis Service Status

### Reachability: **YES ✅**

```
Container: tenderai-redis (f4cb9fbb855b)
Image: redis:7
Port: 6379 (exposed on 0.0.0.0:6379)
Status: UP (51+ minutes)
Network: tenderai_net (internal bridge)
```

**Ping Test Result:**
```
redis.ping() → True
```

---

## 2. Client Library & Configuration

### Library Used: **redis-py 5.0.0+** (Synchronous)

**Service Dependency:** Backend API Gateway (`backend/services/api-gateway/pyproject.toml`)
```toml
redis = "^5.0.0"
```

### Connection Configuration

**File:** `backend/services/api-gateway/app/security/auth/key_manager.py` (lines 248-256)

```python
redis_url = os.getenv("REDIS_URL", "redis://redis:6379/0")
try:
    self.redis_client = redis.from_url(redis_url, decode_responses=True)
    self.redis_client.ping()
    logger.info("✅ Redis client initialisé")
except Exception as e:
    logger.warning(f"⚠️  Redis non disponible : {e}")
    self.redis_client = None
```

**Configuration Details:**
- **Default URL:** `redis://redis:6379/0`
- **DB Index:** 0
- **Decode Responses:** True (returns strings, not bytes)
- **Pool Settings:** None (using defaults from redis-py)
- **Auth:** None (no password)
- **Client Type:** Synchronous (`redis.from_url()`) — NOT async
- **Connection Behavior:** Graceful fallback if Redis unavailable (warning log only)

**Docker Compose Environment Variable:**
```yaml
api-gateway:
  environment:
    REDIS_URL: redis://redis:6379/0
    
scheduler:
  environment:
    REDIS_URL: redis://redis:6379/0
```

---

## 3. Redis Keys Currently in Redis

### Live Test Result:
```
Keys stored: [] (EMPTY)
```

**Command Executed:**
```python
docker exec tenderai-api python3 -c "
import redis
r = redis.Redis(host='redis', port=6379, db=0, decode_responses=True)
print('ping:', r.ping())
print('keys:', r.keys('*'))
"
```

**Output:**
```
ping: True
keys: []
```

---

## 4. Redis Features & Usage Patterns

### A. **Key Rotation Lock** — ACTIVELY USED ✅

**Purpose:** Prevent race conditions in multi-instance deployments during JWT key rotation

**Location:** `backend/services/api-gateway/app/security/auth/key_manager.py` (lines 325-348)

**Lock Implementation:**
```python
lock_key = "key_rotation_lock"
lock_acquired = self.redis_client.set(
    lock_key, "1", nx=True, ex=30
)
```

**Key Name:** `key_rotation_lock`  
**TTL:** 30 seconds  
**Lock Strategy:** SET with NX (only if not exists) + EX (expiry)  
**Fallback:** Works without Redis but logs warning about race condition risk

**How It Works:**
1. When rotation is triggered, attempts to acquire lock with 30s expiry
2. If another instance already holds lock → skip rotation (idempotent)
3. If lock acquired → perform rotation, then release via key expiry
4. If Redis unavailable → proceed without lock (risky in multi-instance)

---

### B. **Dashboard Admin Cache** — DOCUMENTED BUT NOT IMPLEMENTED ❌

**Location:** `backend/services/api-gateway/app/main.py` (line 2687)

**Documentation:**
```python
"""
Redis Cache: "dashboard:admin:{tenant_id}" TTL=60s
"""
```

**Status:** 
- **Documented** in docstring
- **NOT IMPLEMENTED** in code (no actual redis client calls)
- Dashboard endpoint queries database directly without caching

**Potential Key Pattern:** `dashboard:admin:{tenant_id}`  
**Planned TTL:** 60 seconds

---

### C. **Dashboard User Cache** — DOCUMENTED BUT NOT IMPLEMENTED ❌

**Location:** `backend/services/api-gateway/app/main.py` (line 2810)

**Documentation:**
```python
"""
Redis Cache: "dashboard:user:{user_id}" TTL=30s
"""
```

**Status:**
- **Documented** in docstring
- **NOT IMPLEMENTED** in code (no actual redis client calls)
- User dashboard endpoint queries database directly without caching

**Potential Key Pattern:** `dashboard:user:{user_id}`  
**Planned TTL:** 30 seconds

---

### D. **Rate Limiting** — POSTGRES-BASED (No Redis) ✅

**Location:** `backend/services/api-gateway/app/core/ratelimit.py` (lines 1-30)

**Status:** **NOT USING REDIS**

```python
# Pas de Redis nécessaire — PostgreSQL suffit pour ce volume.
```

**Implementation:**
- Rate limiting stored in PostgreSQL table: `login_attempts`
- Max 5 attempts per IP per minute
- Max 10 attempts per email per minute
- Checked at login endpoint before authentication

**Conclusion:** Redis not needed for rate limiting (volume is low enough for PostgreSQL)

---

### E. **Session Cleanup Job** — NO REDIS USAGE ✅

**Location:** `backend/services/scheduler/jobs.py`

**Status:** HTTP-based job (no direct Redis usage)

- Scheduler calls API Gateway endpoint
- No direct Redis/database connection from scheduler
- Session cleanup logic in API Gateway (PostgreSQL-based)

---

### F. **Key Rotation Scheduler Job** — NO REDIS USAGE ✅

**Location:** `backend/services/scheduler/jobs.py`

**Status:** HTTP-based job (no direct Redis usage)

- Scheduler calls API Gateway endpoint
- No direct Redis/database connection from scheduler
- Key rotation logic in API Gateway (uses Redis lock via key_manager)

---

## 5. Docker Compose Configuration

**File:** `backend/infra/docker-compose.yml` (lines 22-27)

```yaml
redis:
  image: redis:7
  container_name: tenderai-redis
  ports:
    - "6379:6379"
  networks:
    - tenderai_net
```

### Redis Service Details:

| Property | Value |
|----------|-------|
| **Image** | `redis:7` (latest 7.x) |
| **Version** | 7.4.7 (from boot logs) |
| **Container Name** | tenderai-redis |
| **Port Mapping** | 6379:6379 (host:container) |
| **Persistence** | ❌ NO (no volumes defined) |
| **Configuration** | Default (no config file) |
| **Mode** | Standalone |
| **Memory Limit** | ❌ NO limit (auto-unlimited) |
| **Network** | tenderai_net (bridge) |
| **Health Check** | ❌ NO |
| **Startup Mode** | Service start only (no condition checking in compose) |

### Boot Logs:
```
Redis version=7.4.7, bits=64, commit=00000000, modified=0, pid=1, just started
Running mode=standalone, port=6379
Server initialized
Ready to accept connections tcp
```

---

## 6. Misconfiguration & Security Issues Found

### 🔴 **ISSUE 1: No Persistence** (Critical for Production)

**Severity:** MEDIUM

**Problem:**
- Redis service has NO volumes defined
- All data in memory only
- If container restarts → ALL keys lost
- Key rotation locks, dashboard cache all lost on restart

**Impact:**
- Key rotation lock loss → race conditions if multiple instances rotate simultaneously after restart
- Cache loss → minor performance impact only (mostly non-critical cache)

**Recommendation:**
- Add persistent volume for production: `redis_data:/data`
- Configure `save` strategy in redis.conf

---

### 🔴 **ISSUE 2: No Authentication** (Critical for Production)

**Severity:** HIGH

**Problem:**
- Redis service has NO password
- Anyone with network access can read/write to Redis
- No `requirepass` configured
- Running on 0.0.0.0:6379 (accessible from external network if firewall misconfigured)

**Current Status:**
- DEV: OK (isolated Docker network)
- PROD: ❌ MAJOR SECURITY RISK

**Recommendation:**
- Set Redis password via `requirepass` in redis.conf
- Use `redis://:password@host:port` in connection string
- Restrict network access to Redis (internal network only)

---

### 🟡 **ISSUE 3: No Memory Limit** (Moderate)

**Severity:** MEDIUM

**Problem:**
- Redis can grow unbounded in memory
- No `maxmemory` policy configured
- Could consume all host memory if cache grows

**Current Impact:**
- Low (only key_rotation_lock actively used)
- Dashboard caches not implemented yet

**Recommendation:**
- Set `maxmemory 256mb` in production
- Set `maxmemory-policy allkeys-lru` (evict least recent when full)

---

### 🟡 **ISSUE 4: No Health Check** (Minor)

**Severity:** LOW

**Problem:**
- Docker Compose doesn't define health check for Redis
- No guarantee Redis is healthy before dependent services start
- API Gateway `depends_on` only checks "service_started", not health

**Current Impact:**
- API Gateway might start before Redis is ready to accept connections
- Handled gracefully with warning log (redis_client = None fallback)

**Recommendation:**
- Add health check to compose:
```yaml
healthcheck:
  test: ["CMD", "redis-cli", "ping"]
  interval: 5s
  timeout: 3s
  retries: 3
```

---

### 🟡 **ISSUE 5: Scheduler Has Optional REDIS_URL** (Minor)

**Severity:** LOW

**Problem:**
- Scheduler has `REDIS_URL` configured in compose
- But scheduler doesn't actually use Redis (no redis library in pyproject.toml)
- Empty/unused configuration

**Recommendation:**
- Remove `REDIS_URL: redis://redis:6379/0` from scheduler service if not needed

---

## 7. Summary Table

| Feature | Status | Type | Persistence | Auth | Notes |
|---------|--------|------|-------------|------|-------|
| **Key Rotation Lock** | ✅ ACTIVE | Critical | ❌ No | ❌ No | Race condition risk in multi-instance without persistence |
| **Dashboard Admin Cache** | ❌ NOT IMPL | Planned | — | — | Documented but code doesn't implement |
| **Dashboard User Cache** | ❌ NOT IMPL | Planned | — | — | Documented but code doesn't implement |
| **Rate Limiting** | ✅ PostgreSQL | Active | N/A | N/A | Uses Postgres, not Redis |
| **Session Cleanup** | ✅ HTTP Job | Active | N/A | N/A | No direct Redis usage |
| **Key Rotation Job** | ✅ HTTP Job | Active | N/A | N/A | No direct Redis usage |

---

## 8. Assessment Summary

### Overall Redis Implementation State: **70% COMPLETE & FRAGMENTED**

### Active Features (Working):
✅ Key rotation distributed lock (prevents concurrent rotations)  
✅ Redis connected and responding  
✅ Graceful fallback when unavailable

### Incomplete/Planned:
⏳ Dashboard caching (documented, not implemented)  
⏳ User dashboard caching (documented, not implemented)

### Missing in Current Setup:
❌ Persistence for production  
❌ Authentication/password  
❌ Memory limits  
❌ Health checks  
❌ Session storage (optional but useful)  
❌ JWT blacklist / JTI revocation cache (mentioned in CONTEXTE.md but not found in code)

### Production Readiness: **NOT READY** 🚫

Current implementation is suitable for **development only**. Before production:

1. **MUST:** Add Redis persistence (volume mount)
2. **MUST:** Add authentication (requirepass)
3. **SHOULD:** Add memory limits (maxmemory policy)
4. **SHOULD:** Add health checks
5. **SHOULD:** Implement planned dashboard caching
6. **RECOMMENDED:** Implement JTI revocation cache for logout security

---

## 9. Files Involved

**Backend:**
- `backend/services/api-gateway/app/security/auth/key_manager.py` — Redis lock usage
- `backend/services/api-gateway/app/core/ratelimit.py` — Rate limiting (Postgres, not Redis)
- `backend/services/api-gateway/app/main.py` — Dashboard cache documentation
- `backend/infra/docker-compose.yml` — Redis service definition
- `backend/services/api-gateway/pyproject.toml` — redis 5.0.0+ dependency

**Scheduler:**
- `backend/services/scheduler/config.py` — REDIS_URL env var (unused)
- `backend/services/scheduler/pyproject.toml` — no redis dependency

---

## 10. Recommendations for Next Steps

### Immediate (Before Production):

1. **Add Persistence Volume:**
   ```yaml
   redis:
     volumes:
       - redis_data:/data
   volumes:
     redis_data:
   ```

2. **Configure Redis Password:**
   ```yaml
   environment:
     REDIS_PASSWORD: <strong-password>
   ```
   Update connection string: `redis://:password@redis:6379/0`

3. **Add Health Check:**
   ```yaml
   healthcheck:
     test: ["CMD", "redis-cli", "ping"]
   ```

### Medium Term (Optimization):

4. **Implement Dashboard Caching** (performance improvement)
5. **Add JTI Revocation Cache** (logout security enhancement)
6. **Implement Session Cache** (if user sessions needed)

### Long Term (Scaling):

7. **Redis Cluster Setup** (for multi-instance deployments)
8. **Monitoring & Alerting** (memory usage, replication lag)
9. **Backup Strategy** (RDB snapshots, AOF logs)

---

**Report Generated:** April 12, 2026  
**No modifications made to codebase during investigation.**
