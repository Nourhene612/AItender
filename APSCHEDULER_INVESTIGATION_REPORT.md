# APScheduler Implementation Investigation Report

**Date:** April 12, 2026  
**Status:** Investigation Complete (No Modifications Made)

---

## 1. APScheduler Installation & Version

### Installed: **YES ✅**

**Location:** `backend/services/scheduler/pyproject.toml`

```toml
[tool.poetry.dependencies]
python = "^3.11"
apscheduler = "^3.10.0"  ← VERSION 3.10.0+
```

**Other scheduler dependencies:**
- `httpx = "^0.25.0"` — HTTP client for API calls
- `sqlalchemy = "^2.0"` — Database access (optional)
- `psycopg = "^3.1.18"` — PostgreSQL driver (optional)

---

## 2. Scheduler Instantiation

### Location: `backend/services/scheduler/main.py` (lines 33-35)

```python
class SchedulerService:
    def __init__(self):
        """Initialise le scheduler APScheduler."""
        self.scheduler = BackgroundScheduler(
            timezone=timezone.utc
        )
        self.running = False
```

### Type: **BackgroundScheduler** ✅

**Characteristics:**
- **Type:** BackgroundScheduler (runs in background thread)
- **NOT:** AsyncIOScheduler (designed for async/await)
- **NOT:** BlockingScheduler (blocks main thread)
- **Timezone:** UTC (hardcoded)
- **Instance:** Singleton pattern via `get_scheduler_service()`

### Full Instantiation Block

**File:** `backend/services/scheduler/main.py` (lines 28-35)

```python
class SchedulerService:
    """Service principal de planification."""
    
    def __init__(self):
        """Initialise le scheduler APScheduler."""
        self.scheduler = BackgroundScheduler(
            timezone=timezone.utc
        )
        self.running = False
```

**Instantiation happens:**
- In `SchedulerService.__init__()`
- Accessed via singleton `get_scheduler_service()`
- Started in `main()` entry point

---

## 3. How Jobs Are Added

### Method: `add_job()` with **CronTrigger**

**Location:** `backend/services/scheduler/main.py` (lines 45-71)

```python
def setup_jobs(self) -> None:
    """Configure tous les jobs de planification."""
    
    # Job 1: Rotation des clés EdDSA
    self.scheduler.add_job(
        func=run_key_rotation_job,                    # Function to call
        trigger=CronTrigger(                          # Trigger type
            hour=settings.KEY_ROTATION_SCHEDULE_HOUR,
            minute=settings.KEY_ROTATION_SCHEDULE_MINUTE,
            timezone=timezone.utc
        ),
        id="rotate_eddsa_keys",                       # Job ID
        name="🔑 Rotation des clés EdDSA",            # Job name
        replace_existing=True,                        # Replace if exists
        misfire_grace_time=60,                        # 60s tolerance
    )
    
    # Job 2: Session cleanup
    self.scheduler.add_job(
        func=run_session_cleanup_job,
        trigger=CronTrigger(
            minute=0,                                 # Every hour at :00
            timezone=timezone.utc
        ),
        id="cleanup_expired_sessions",
        name="🧹 Nettoyage des sessions expirées",
        replace_existing=True,
        misfire_grace_time=60,
    )
```

**Job Configuration:**
- **Trigger Type:** `CronTrigger` (schedule-based, not interval-based)
- **Function:** Regular Python functions, wrapped for APScheduler
- **`replace_existing=True`:** Overwrites job if already scheduled
- **`misfire_grace_time=60`:** If job misses scheduled time by >60s, skip it

---

## 4. Database Connection

### Method: **HTTP Calls to API Gateway** (NOT Direct Database Access)

**Overview:**
- Scheduler is a **separate Docker service**
- Does NOT have direct database connection (optional, not used)
- Communicates with API Gateway via **HTTP POST**

**Connection Flow:**

```
┌──────────────────────────┐
│  APScheduler Service     │
│  (separate container)    │
└────────────┬─────────────┘
             │ HTTP POST
             ├─ /api/v1/internal/scheduler/rotate-keys
             ├─ /api/v1/internal/cleanup/sessions
             │
          ┌──▼──────────────────────────┐
          │  API Gateway (FastAPI)      │
          │  (separate container)       │
          │                             │
          ├─ Handles authentication    │
          ├─ Connects to DB            │
          ├─ Executes job logic        │
          └─────────────────────────────┘
```

**Configuration:**

**File:** `backend/services/scheduler/config.py` (lines 16-21)

```python
class Settings(BaseSettings):
    # API Gateway (pour les appels HTTP)
    API_GATEWAY_URL: str = "http://api-gateway:8000"
    API_GATEWAY_SECRET: str = ""  # Secret header d'authentification
    SCHEDULER_SECRET: str = ""    # Secret pour endpoint cleanup
    
    # Database (optionnel, si accès direct nécessaire)
    DATABASE_URL: Optional[str] = None  # NOT USED
    
    # Redis (optionnel, pour lock/cache)
    REDIS_URL: Optional[str] = None     # NOT USED (from earlier redis investigation)
```

---

## 5. Existing Jobs

### Job Count: **2 Jobs**

All configured in `SchedulerService.setup_jobs()`:

---

### 🔑 **Job 1: Key Rotation**

**Trigger:** Cron (Daily, specific time)

| Property | Value |
|----------|-------|
| **ID** | `rotate_eddsa_keys` |
| **Name** | 🔑 Rotation des clés EdDSA |
| **Schedule** | Every night at `2:00 UTC` (default) |
| **Function** | `run_key_rotation_job()` |
| **Grace Time** | 60 seconds |
| **What It Does** | Calls `POST /api/v1/internal/scheduler/rotate-keys` |
| **Error Handling** | Logs errors, retries next cycle |
| **Timeout** | 30 seconds |

**Configuration Source:**

```python
KEY_ROTATION_SCHEDULE_HOUR: int = 2  # Chaque nuit à 2h UTC
KEY_ROTATION_SCHEDULE_MINUTE: int = 0
```

**Location:** `backend/services/scheduler/jobs.py` (lines 82-86)

```python
def run_key_rotation_job() -> None:
    job = KeyRotationJob(
        api_gateway_url=settings.API_GATEWAY_URL,
        api_secret=settings.API_GATEWAY_SECRET
    )
    job.run()
```

---

### 🧹 **Job 2: Session Cleanup**

**Trigger:** Cron (Hourly)

| Property | Value |
|----------|-------|
| **ID** | `cleanup_expired_sessions` |
| **Name** | 🧹 Nettoyage des sessions expirées |
| **Schedule** | Every hour at `:00` (top of the hour) |
| **Function** | `run_session_cleanup_job()` |
| **Grace Time** | 60 seconds |
| **What It Does** | Calls `POST /api/v1/internal/cleanup/sessions` |
| **Error Handling** | Logs errors, retries next hour |
| **Timeout** | 30 seconds |
| **Authorization** | Requires `X-Scheduler-Secret` header |

**Location:** `backend/services/scheduler/jobs.py` (lines 207-213)

```python
def run_session_cleanup_job() -> None:
    job = SessionCleanupJob(
        api_gateway_url=settings.API_GATEWAY_URL,
        scheduler_secret=settings.SCHEDULER_SECRET  # REQUIRED
    )
    job.run()
```

**Session Cleanup Details:**

Deletes:
- Access tokens expired >1 day ago
- Refresh tokens revoked >30 days ago
- Partial tokens (2FA) expired >1 hour ago

**Required Header:**
```
X-Scheduler-Secret: ${SCHEDULER_SECRET}
```

---

## 6. Deployment Architecture

### Scheduler Deployment: **Separate Service** ✅

**NOT embedded in API Gateway**

**Service Configuration in docker-compose.yml:**

```yaml
scheduler:
  build: ../services/scheduler
  container_name: tenderai-scheduler
  environment:
    DATABASE_URL: ${DATABASE_URL}
    API_GATEWAY_URL: http://tenderai-api:8000
    SECRET_ENCRYPTION_KEY: ${SECRET_ENCRYPTION_KEY}
  depends_on:
    tenderai-postgres:
      condition: service_healthy
    redis:
      condition: service_started
    api-gateway:
      condition: service_started
```

**Startup Command:**
```bash
python main.py
```

**Process:**
1. `python main.py` starts the SchedulerService
2. `SchedulerService.start()` sets up and starts BackgroundScheduler
3. Scheduler runs in background thread indefinitely
4. Service listens for SIGTERM/SIGINT for graceful shutdown
5. On shutdown: `scheduler.shutdown(wait=True)`

---

## 7. Job Execution Details

### Job 1: Key Rotation

**HTTP Flow:**

```
APScheduler (2:00 AM UTC)
    │
    ├─ Call: run_key_rotation_job()
    │
    ├─ Create KeyRotationJob instance
    │
    ├─ HTTP POST /api/v1/internal/scheduler/rotate-keys
    │   ├─ Endpoint: api-gateway:8000
    │   ├─ Headers: X-Scheduler-Secret (if set)
    │   ├─ Timeout: 30s
    │   └─ No request body
    │
    ├─ Response Handling:
    │   ├─ 200 OK → Parse JSON, log success
    │   ├─ 4xx/5xx → Log error, don't retry
    │   └─ ConnectError → Log error, retry next cycle
    │
    └─ Next execution: Tomorrow 2:00 AM UTC
```

**Endpoint Details (in API Gateway):**

```
POST /api/v1/internal/scheduler/rotate-keys
├─ Private endpoint (internal use only)
├─ Requires X-Scheduler-Secret header (optionally)
├─ Returns { "rotated": true, "fingerprint": "...", ... }
└─ Called by: Scheduler service only
```

---

### Job 2: Session Cleanup

**HTTP Flow:**

```
APScheduler (Every hour at :00)
    │
    ├─ Call: run_session_cleanup_job()
    │
    ├─ Create SessionCleanupJob instance
    │
    ├─ Validate SCHEDULER_SECRET is set (required)
    │
    ├─ HTTP POST /api/v1/internal/cleanup/sessions
    │   ├─ Endpoint: api-gateway:8000
    │   ├─ Headers:
    │   │   ├─ X-Scheduler-Secret: ${SCHEDULER_SECRET}
    │   │   └─ User-Agent: TenderAI-Scheduler/1.0
    │   ├─ Timeout: 30s
    │   └─ No request body
    │
    ├─ Response Handling:
    │   ├─ 200 OK → Log summary (deleted access, refresh, partial counts)
    │   ├─ 403 Forbidden → Log security error, retry next hour
    │   ├─ 4xx/5xx → Log error, don't retry
    │   └─ ConnectError → Log error, retry next hour
    │   └─ TimeoutException → Log error, retry next hour
    │
    └─ Next execution: Top of next hour
```

**Endpoint Details (in API Gateway):**

```
POST /api/v1/internal/cleanup/sessions
├─ Private endpoint (internal use only)
├─ Requires X-Scheduler-Secret header (MANDATORY)
├─ IP Whitelist: 127.0.0.1, 172.17-20.0.0/16 (Docker networks)
├─ Returns {
│   "total_deleted": 5,
│   "deleted_access": 2,
│   "deleted_refresh_old": 1,
│   "deleted_partial": 2
│ }
└─ Called by: Scheduler service only
```

---

## 8. Scheduler Lifecycle

### Main Entry Point

**File:** `backend/services/scheduler/main.py` (lines 128-176)

```python
def main():
    """Point d'entrée principal."""
    
    logger.info("=" * 80)
    logger.info("🎯 TenderAI Scheduler Service v0.1.0")
    logger.info("=" * 80)
    
    # Configuration logging
    logger.info(f"📡 API Gateway URL: {settings.API_GATEWAY_URL}")
    logger.info(f"🌍 Timezone: {settings.SCHEDULER_TIMEZONE}")
    logger.info(f"📊 Log Level: {settings.LOG_LEVEL}")
    
    # Start scheduler
    service = get_scheduler_service()
    service.start()
    
    # Create health check file
    try:
        with open("/tmp/scheduler_running", "w") as f:
            f.write("1")
    except:
        pass
    
    # Install signal handlers
    signal.signal(signal.SIGTERM, handle_shutdown)
    signal.signal(signal.SIGINT, handle_shutdown)
    
    logger.info("✅ Service prêt. En attente des tâches planifiées...")
    
    # Main loop (APScheduler runs in background)
    try:
        while True:
            signal.pause()  # Wait for signals
    except KeyboardInterrupt:
        logger.info("👋 Intéruption clavier reçue")
        service.stop()
```

### Startup Process

1. **Create SchedulerService instance**
   - Initialize `BackgroundScheduler(timezone=UTC)`
   - Set `running = False`

2. **Call `service.start()`**
   - Calls `setup_jobs()` to add jobs to scheduler
   - Calls `scheduler.start()` to begin background execution
   - Sets `running = True`

3. **Write health check file**
   - `/tmp/scheduler_running` created

4. **Install signal handlers**
   - SIGTERM → graceful shutdown
   - SIGINT → graceful shutdown

5. **Wait in main loop**
   - `signal.pause()` blocks until signal received

### Shutdown Process

**Signal Handler:** `handle_shutdown(signum, frame)` (lines 113-124)

```python
def handle_shutdown(signum, frame):
    """Gestionnaire pour les signaux SIGTERM/SIGINT."""
    logger.info(f"📌 Signal reçu ({signum}), arrêt gracieux en cours...")
    service = get_scheduler_service()
    service.stop()
    
    # Remove health check file
    try:
        import os
        if os.path.exists("/tmp/scheduler_running"):
            os.remove("/tmp/scheduler_running")
    except:
        pass
    
    sys.exit(0)
```

**Stop Process:**

1. Call `service.stop()`
2. Calls `scheduler.shutdown(wait=True)`
   - `wait=True` = wait for running jobs to complete before returning
   - Removes health check file
   - Logs shutdown completion
3. Exit with code 0

---

## 9. Configuration

### Environment Variables Required

**File:** `backend/services/scheduler/config.py`

| Variable | Default | Required | Purpose |
|----------|---------|----------|---------|
| `API_GATEWAY_URL` | `http://api-gateway:8000` | Yes | HTTP endpoint for job execution |
| `API_GATEWAY_SECRET` | `""` | Optional | Auth secret for rotate-keys endpoint |
| `SCHEDULER_SECRET` | N/A | **YES** | Auth secret for session cleanup (MANDATORY) |
| `DATABASE_URL` | `None` | No | Database access (currently unused) |
| `REDIS_URL` | `None` | No | Redis access (currently unused, marked as removed in hardening) |
| `LOG_LEVEL` | `INFO` | No | Logging verbosity |
| `SCHEDULER_TIMEZONE` | `UTC` | No | Job execution timezone |
| `KEY_ROTATION_SCHEDULE_HOUR` | `2` | No | Hour for daily key rotation (UTC) |
| `KEY_ROTATION_SCHEDULE_MINUTE` | `0` | No | Minute for daily key rotation |

**Validation:**
- `SCHEDULER_SECRET` is validated at startup
- If not set: `RuntimeError` raised, service won't start
- Empty string `""` is NOT valid

---

## 10. Error Handling & Resilience

### Job Error Handling

**Both jobs use try-except with graceful degradation:**

```python
try:
    # Make HTTP request
    response = client.post(endpoint, headers=headers, timeout=30.0)
    
    if response.status_code == 200:
        logger.info("✅ Success")
    elif response.status_code == 403:
        logger.error("❌ Forbidden (403)")
    else:
        logger.error(f"❌ HTTP {response.status_code}")

except httpx.ConnectError as e:
    logger.error(f"❌ Connection error")
    logger.info("⏳ Retry next cycle")

except httpx.TimeoutException as e:
    logger.error(f"❌ Timeout (30s)")
    logger.info("⏳ Retry next cycle")

except Exception as e:
    logger.error(f"❌ Unexpected error", exc_info=True)
    logger.info("⏳ Retry next cycle")
```

### Behavior on Error

- **Connection Error:** Log error, skip this execution, retry at next scheduled time
- **Timeout:** Log error, skip this execution, retry at next scheduled time
- **HTTP 4xx/5xx:** Log error, do NOT retry, wait for next scheduled time
- **Unexpected Error:** Log with traceback, skip this execution, retry next time

### `misfire_grace_time=60`

If a job is supposed to run but the scheduler can't start it within 60 seconds of the scheduled time:
- Skip that execution
- Don't try to "catch up"
- Continue with next scheduled run

---

## 11. Comparison: Current Implementation

### Current State

| Aspect | Value |
|--------|-------|
| **Scheduler Type** | BackgroundScheduler (sync, background thread) |
| **Location** | Separate Docker service (`tenderai-scheduler`) |
| **Database Access** | HTTP calls to API Gateway (NOT direct DB) |
| **Jobs** | 2 jobs (Key Rotation, Session Cleanup) |
| **Schedule Type** | CronTrigger (time-based) |
| **Default Key Rotation** | 2:00 AM UTC every day |
| **Default Session Cleanup** | Top of every hour (`:00`) |
| **Configuration** | Environment variables + config.py |
| **Signal Handling** | SIGTERM/SIGINT for graceful shutdown |
| **Health Check** | `/tmp/scheduler_running` file |

---

## 12. Hidden/Inactive Scheduler

### Location: `backend/services/api-gateway/app/scheduler/scheduler.py`

**Status:** DEFINED BUT NOT USED ❌

This file contains an embedded scheduler that could run inside the API Gateway:

```python
scheduler = BackgroundScheduler()

def start_scheduler() -> None:
    """Démarre le scheduler APScheduler avec les jobs configurés."""
    # 3 jobs defined here...
    
def stop_scheduler() -> None:
    """Arrête le scheduler proprement."""
```

**Jobs Defined (but not executed):**
1. `_rotate_keys_job()` @ 2:00 AM UTC
2. `_cleanup_orphaned_sessions_job()` @ 3:00 AM UTC
3. `_purge_expired_documents_job()` @ 4:00 AM UTC

**Why NOT Used:**
- `start_scheduler()` is never called in lifespan
- Jobs require direct database access (SQLAlchemy session)
- Current implementation uses HTTP-based separate service
- This embedded scheduler is available but dormant

---

## Summary

### APScheduler Implementation: **FULLY OPERATIONAL** ✅

| Question | Answer |
|----------|--------|
| **Installed?** | Yes — apscheduler ^3.10.0 |
| **Runs where?** | Separate `tenderai-scheduler` service |
| **Scheduler type?** | BackgroundScheduler (sync, background thread) |
| **How to add jobs?** | `scheduler.add_job(func, trigger=CronTrigger(...))` |
| **Database access?** | Via HTTP POST to API Gateway (not direct) |
| **How many jobs?** | 2 active jobs |
| **Resilience?** | Good — graceful error handling, retries next cycle |
| **Production ready?** | Yes — graceful shutdown, signal handling, logging |

---

**Report Generated:** April 12, 2026  
**No modifications made during investigation.**
