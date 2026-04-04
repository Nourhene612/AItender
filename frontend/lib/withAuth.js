import { useAuth } from "../context/AuthContext";
import { useRouter } from "next/router";
import { useEffect } from "react";

/**
 * Wrapper pour protéger une page
 * Redirige vers /login si pas authentifié
 */
export function withAuth(Component) {
  return function ProtectedPage(props) {
    const { user, ready } = useAuth();
    const router = useRouter();

    useEffect(() => {
      if (ready && !user) {
        router.replace(`/login?redirect=${encodeURIComponent(router.asPath)}`);
      }
    }, [ready, user, router]);

    if (!ready) return null; // Attend que l'auth soit vérifiée
    if (!user) return null;  // Pas connecté

    return <Component {...props} />;
  };
}
