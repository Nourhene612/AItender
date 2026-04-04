// =============================================================================
// context/AuthContext.jsx — Contexte d'authentification global
//
// Fournit à toute l'application :
//   - user       : profil de l'utilisateur connecté
//   - tenant     : infos du tenant (nom, couleur, plan)
//   - login()    : POST /auth/login → sauvegarde les tokens → redirige
//   - logout()   : POST /auth/logout → révoque la session → redirige
//   - loading    : true pendant les appels API
//   - error      : message d'erreur de connexion
//
// SÉCURITÉ :
//   tenant_id vient exclusivement de l'API (/auth/me) — jamais du frontend.
//   Le frontend ne connaît pas et n'envoie jamais le tenant_id.
// =============================================================================

import { createContext, useContext, useState, useEffect } from "react";
import { useRouter } from "next/router";
import { login as apiLogin, logout as apiLogout, getMe } from "../lib/api";

const AuthContext = createContext(null);

// ── Module-level guard against React StrictMode double-mount ──────────────────
// In React 18 StrictMode (dev only), components are unmounted and remounted to test
// cleanup handlers. A useRef inside a component would be reset on remount, so we use
// a module-level variable that persists across component remounts.
// (In production, this has no effect as StrictMode is disabled)
let appAuthInitialized = false;

export function AuthProvider({ children }) {
  const router = useRouter();

  const [user,    setUser]    = useState(null);
  const [tenant,  setTenant]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const [ready,   setReady]   = useState(false); // true quand l'init est terminée

  // ── Au chargement : recharger le profil (cookies gérés automatiquement) ─────
  // With httpOnly cookies, we don't check localStorage for tokens.
  // Just attempt to fetch the user profile — if a valid access_token cookie exists,
  // the backend will return the user data. If not (or if it's invalid/expired),
  // the response interceptor will attempt refresh, or redirect to /login if that fails.
  useEffect(() => {
    async function init() {
      // ✅ STRICTMODE FIX: Check module-level flag (survives remounts)
      if (appAuthInitialized) {
        setReady(true);
        return;
      }
      appAuthInitialized = true;

      try {
        const profile = await getMe();
        applyProfile(profile);
      } catch {
        // Not logged in or session error
        // The response interceptor already handles redirect to /login if needed
      }
      setReady(true);
    }
    init();
  }, []);

  // ── Applique le profil reçu de /auth/me ───────────────────────────────────
  function applyProfile(profile) {
    // Normaliser le rôle : extraire le nom s'il vient sous forme d'objet
    const normalizedRole = profile.role?.name ?? profile.role ?? "";
    
    setUser({
      id:             profile.id,
      email:          profile.email,
      full_name:      profile.full_name,
      role:           normalizedRole,
      is_active:      profile.is_active,
      totp_enabled:   profile.totp_enabled ?? false,
    });
    setTenant({
      id:    profile.tenant_id,
      name:  profile.tenant_name,
      plan:  profile.subscription_plan,
      color: profile.tenant_color || "#D4A84B",
    });
  }

  // ── Login ─────────────────────────────────────────────────────────────────
  async function login(email, password) {
    setLoading(true);
    setError(null);
    try {
      // 1. Obtain tokens — backend sets access_token and refresh_token httpOnly cookies automatically
      const authResponse = await apiLogin(email, password);
      // ✅ No need to call saveTokens() — cookies are set by backend, managed automatically

      // 2. Load enriched profile (tenant_name, tenant_color, etc.)
      //    tenant_id comes from backend — frontend never calculates it
      const profile = await getMe();
      applyProfile(profile);

      // 3. Redirect to dashboard
      router.push("/dashboard");
    } catch (err) {
      const msg = err?.response?.data?.detail || "Email ou mot de passe incorrect.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  // ── Finalize login after authentication (used for 2FA flow) ─────────────────
  // The access_token and refresh_token httpOnly cookies are already set by backend.
  // Just load the user profile.
  // Optional redirect param redirects to a specific page instead of /dashboard.
  async function finalizeLogin(redirect = null) {
    try {
      const profile = await getMe();
      applyProfile(profile);
      const target = redirect || "/dashboard";
      router.push(target);
    } catch (err) {
      throw err;
    }
  }

  // ── Logout ────────────────────────────────────────────────────────────────
  async function logout() {
    setLoading(true);
    try {
      await apiLogout(); // revoke session on server — backend deletes cookies
    } catch {
      // Disconnect anyway on client
    } finally {
      setUser(null);
      setTenant(null);
      setLoading(false);
      router.push("/login");
    }
  }

  // ── Mettre à jour le profil local (après modification) ─────────────────────
  function updateUserProfile(updates) {
    setUser((prev) => prev ? { ...prev, ...updates } : null);
  }

  // Ne pas afficher les pages avant que l'init soit terminée
  if (!ready) return null;

  return (
    <AuthContext.Provider value={{ user, tenant, login, logout, finalizeLogin, loading, error, setError, ready, updateUserProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return ctx;
}
