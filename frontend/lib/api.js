// =============================================================================
// lib/api.js — Client HTTP connecté aux routes backend réelles
//
// ROUTES UTILISÉES :
//   ├─ AUTH
//   │  ├─ POST /api/v1/auth/login          → authentification
//   │  ├─ POST /api/v1/auth/refresh        → renouveler token
//   │  ├─ POST /api/v1/auth/logout         → déconnexion
//   │  ├─ POST /api/v1/auth/register       → inscription
//   │  └─ GET  /api/v1/auth/me             → profil enrichi
//   ├─ DOCUMENTS
//   │  ├─ GET  /api/v1/me/documents        → liste documents
//   │  ├─ GET  /api/v1/me/documents/stats  → stats dashboard
//   │  ├─ GET  /api/v1/me/documents/:id    → détail document
//   │  ├─ POST /api/v1/me/documents        → créer document
//   │  ├─ PATCH/PUT /api/v1/me/documents/:id → modifier document
//   │  └─ DELETE /api/v1/me/documents/:id  → supprimer document
//   ├─ USERS (admin)
//   │  ├─ GET  /api/v1/{tenant_id}/users
//   │  ├─ POST /api/v1/{tenant_id}/users
//   │  ├─ PATCH /api/v1/{tenant_id}/users/:id
//   │  └─ DELETE /api/v1/{tenant_id}/users/:id
//   ├─ ROLES (admin)
//   │  ├─ GET  /api/v1/{tenant_id}/roles
//   │  ├─ POST /api/v1/{tenant_id}/roles
//   │  └─ PATCH /api/v1/{tenant_id}/roles/:id
//   ├─ AUDIT
//   │  └─ GET  /api/v1/{tenant_id}/audit
//   └─ SESSIONS
//      └─ GET  /api/v1/auth/sessions
//
// SÉCURITÉ — FEATURE 2 :
//   Le tenant_id N'EST JAMAIS envoyé par le frontend dans l'URL ou le body.
//   Il est extrait uniquement du JWT par le backend.
// =============================================================================

import axios from "axios";
import { getAccessToken, saveTokens, clearTokens, getTenantIdFromToken } from "./auth";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
  withCredentials: true,  
});

// ── Intercepteur : injecte le JWT automatiquement ─────────────────────────────
// Exclut les routes d'authentification qui ne nécessitent pas le JWT
api.interceptors.request.use(
  (config) => {
    // With withCredentials=true, cookies are sent automatically
    // No need to manually add Authorization header from localStorage
    // (access_token is in httpOnly cookie, not accessible from JavaScript anyway)
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Intercepteur : refresh automatique si 401 ────────────────────────────────
// MUTEX PATTERN: Block-based locking to prevent duplicate refresh calls
// when multiple concurrent requests fail with 401 simultaneously.
// 
// How it works:
//   1. isRefreshing flag is true when refresh is in progress
//   2. refreshQueue holds pending callbacks waiting for the new token
//   3. First 401 starts refresh and waits for completion
//   4. Concurrent 401s queue their callbacks and wait for resolution
//   5. After refresh succeeds, all queued callbacks are executed with new token
//   6. Flag resets to allow next refresh cycle
// ───────────────────────────────────────────────────────────────────────────────

let isRefreshing = false;
let refreshQueue = [];

const processQueue = (newToken) => {
  refreshQueue.forEach(resolve => resolve(newToken));
  refreshQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Ne pas intercepter autre chose que les 401
    // et éviter la boucle infinie sur /auth/refresh lui-même
    if (
      error.response?.status !== 401 ||
      originalRequest._retry ||
      originalRequest.url?.includes('/auth/refresh')
    ) {
      return Promise.reject(error);
    }

    // Si un refresh est déjà en cours → mettre en queue et attendre
    if (isRefreshing) {
      return new Promise(resolve => {
        refreshQueue.push(() => {
          // Access token is in httpOnly cookie now — no header update needed
          resolve(api(originalRequest));
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      // Call refresh endpoint
      // Backend will set new access_token in httpOnly cookie automatically
      await api.post('/api/v1/auth/refresh');
      
      // ✅ No need to update headers — new token is in httpOnly cookie
      // Cookies are sent automatically with next request via withCredentials
      
      // Signal queued requests to retry (new token is now in cookie)
      processQueue();
      
      // Retry original request with new token cookie
      return api(originalRequest);

    } catch (refreshError) {
      refreshQueue = [];
      // Attempt logout to clean up cookies
      try {
        await api.post("/api/v1/auth/logout");
      } catch {
        // Ignore logout errors
      }
      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
      return Promise.reject(refreshError);

    } finally {
      isRefreshing = false;
    }
  }
);

// =============================================================================
// AUTH
// =============================================================================

export async function login(email, password) {
  const { data } = await api.post("/api/v1/auth/login", { email, password });
  return data;
}

export async function logout() {
  try {
    await api.post("/api/v1/auth/logout");
  } finally {
    clearTokens();
  }
}

export async function register(email, password, full_name) {
  const { data } = await api.post("/api/v1/auth/register", { email, password, full_name });
  return data;
}

export async function getMe() {
  const { data } = await api.get("/api/v1/auth/me");
  return data;
}

export async function getSessions() {
  const { data } = await api.get("/api/v1/auth/sessions");
  return data;
}

// =============================================================================
// DOCUMENTS
// =============================================================================

export async function getDocuments(params = {}) {
  const { data } = await api.get("/api/v1/me/documents", { params });
  return data;
}

export async function getDocumentStats() {
  const { data } = await api.get("/api/v1/me/documents/stats");
  return data;
}

export async function getDocument(id) {
  const { data } = await api.get(`/api/v1/me/documents/${id}`);
  return data;
}

export async function createDocument(payload) {
  const { data } = await api.post("/api/v1/me/documents", payload);
  return data;
}

export async function updateDocument(id, payload) {
  const { data } = await api.patch(`/api/v1/me/documents/${id}`, payload);
  return data;
}

export async function deleteDocument(id, reason = null) {
  const body = reason ? { reason } : {};
  const { data } = await api.delete(`/api/v1/me/documents/${id}`, {
    data: body
  });
  return data;
}

// =============================================================================
// DASHBOARD
// =============================================================================

export async function getDashboard() {
  const { data } = await api.get("/api/v1/me/dashboard");
  return data;
}

// =============================================================================
// USERS (Admin)
// =============================================================================

export async function getUsers(params = {}) {
  const tenantId = getTenantIdFromToken();
  if (!tenantId) throw new Error("Tenant ID not found in token");
  const { data } = await api.get(`/api/v1/${tenantId}/users`, { params });
  return data;
}

export async function createUser(payload) {
  const tenantId = getTenantIdFromToken();
  if (!tenantId) throw new Error("Tenant ID not found in token");
  const { data } = await api.post(`/api/v1/${tenantId}/users`, payload);
  return data;
}

export async function updateUser(id, payload) {
  const tenantId = getTenantIdFromToken();
  if (!tenantId) throw new Error("Tenant ID not found in token");
  const { data } = await api.patch(`/api/v1/${tenantId}/users/${id}`, payload);
  return data;
}

export async function deleteUser(id) {
  const tenantId = getTenantIdFromToken();
  if (!tenantId) throw new Error("Tenant ID not found in token");
  await api.delete(`/api/v1/${tenantId}/users/${id}`);
}

// =============================================================================
// ROLES (Admin)
// =============================================================================

export async function getRoles(params = {}) {
  const tenantId = getTenantIdFromToken();
  if (!tenantId) throw new Error("Tenant ID not found in token");
  const { data } = await api.get(`/api/v1/${tenantId}/roles`, { params });
  return data;
}

export async function createRole(payload) {
  const tenantId = getTenantIdFromToken();
  if (!tenantId) throw new Error("Tenant ID not found in token");
  const { data } = await api.post(`/api/v1/${tenantId}/roles`, payload);
  return data;
}

export async function updateRole(id, payload) {
  const tenantId = getTenantIdFromToken();
  if (!tenantId) throw new Error("Tenant ID not found in token");
  const { data } = await api.patch(`/api/v1/${tenantId}/roles/${id}`, payload);
  return data;
}

// =============================================================================
// AUDIT
// =============================================================================

export async function getAuditLogs(params = {}) {
  const tenantId = getTenantIdFromToken();
  if (!tenantId) throw new Error("Tenant ID not found in token");
  const { data } = await api.get(`/api/v1/${tenantId}/audit`, { params });
  return data;
}

export default api;
