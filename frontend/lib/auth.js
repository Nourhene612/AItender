// =============================================================================
// lib/auth.js — JWT Token utilities (cookies handled automatically by backend)
//
// STOCKAGE : httpOnly cookies (backend les pose automatiquement, frontend y accède pas)
// USAGE : Le frontend n'a plus besoin de gérer les tokens — Axios avec
//         withCredentials=true envoie les cookies automatiquement.
//
// STRUCTURE D'UN JWT TenderAI (payload décodé) :
// {
//   "sub": "user-uuid",
//   "tenant_id": "tenant-uuid",   ← extrait par le backend pour RLS
//   "role": "analyst",
//   "permissions": ["documents:read", "documents:write"],
//   "exp": 1234567890,
//   "jti": "token-unique-id"       ← pour détecter le replay
// }
// =============================================================================

// ✅ TOKENS NOW MANAGED VIA HTTPONLY COOKIES — no frontend storage needed

// Placeholder functions kept for compatibility — they do nothing now
export function saveTokens(accessToken, refreshToken = null) {
  // ✅ DEPRECATED: Backend sets cookies automatically. Frontend doesn't store them.
  if (typeof window === "undefined") return;
  // Access token is now in httpOnly cookie — no frontend storage
}

export function getAccessToken() {
  // ✅ Access token is in httpOnly cookie — not accessible from JavaScript
  // Return null — frontend should not read it
  return null;
}

// Supprime tous les tokens (déconnexion)
export function clearTokens() {
  // ✅ DEPRECATED: Backend deletes cookies on /auth/logout
  if (typeof window === "undefined") return;
  // No need to clear localStorage — tokens are in httpOnly cookies
}

// -----------------------------------------------------------------------------
// Décode le payload JWT sans vérifier la signature
// (la vérification se fait côté serveur — on lit juste pour l'UI)
// -----------------------------------------------------------------------------
export function decodeToken(token) {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    // atob décode le base64, puis JSON.parse extrait l'objet
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

// Vérifie si le token d'accès est encore valide (non expiré)
export function isTokenValid() {
  const token = getAccessToken();
  if (!token) return false;
  const payload = decodeToken(token);
  if (!payload?.exp) return false;
  // exp est en secondes Unix, Date.now() en millisecondes
  return payload.exp * 1000 > Date.now();
}

// Extrait le tenant_id depuis le token (pour affichage UI seulement)
// Le backend fait sa propre extraction — cette valeur n'est pas envoyée dans les requêtes
export function getTenantIdFromToken() {
  const payload = decodeToken(getAccessToken());
  return payload?.tenant_id || null;
}
