// =============================================================================
// middleware.js — Protection des routes (Next.js Middleware)
//
// NOTE: La vérification du JWT et les redirections sont gérées côté CLIENT
// via AuthContext.jsx (useAuth hook), pas côté serveur.
//
// Ce fichier désactiverait ce processus. Pour un vrai middleware,
// utiliser des cookies httpOnly au lieu de localStorage.
// =============================================================================

import { NextResponse } from "next/server";

export function middleware(request) {
  // Laisser toutes les requêtes passer
  // La protection est gérée par AuthContext côté client
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api).*)"],
};
