// =============================================================================
// components/Sidebar.jsx — Navigation latérale TenderAI
// =============================================================================
//
// Design : Panel navy #0F1B35 avec accent or — cohérent avec login.jsx
//
// Données affichées depuis AuthContext :
//   user.full_name, user.role
//   tenant.name, tenant.plan, tenant.color
//   → Toutes extraites du JWT via GET /api/v1/auth/me (jamais envoyées)
//
// =============================================================================

import Link from "next/link";
import { useRouter } from "next/router";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {
  LayoutDashboard, FileText, Users, Settings, LogOut,
  ChevronRight,
} from "lucide-react";

// ─── Navigation ──────────────────────────────────────────────────────────────
const getNAV_MAIN = (t) => [
  { href: "/dashboard", label: t("dashboard"), Icon: LayoutDashboard },
  { href: "/documents",  label: t("documents"),        Icon: FileText },
];

const getNAV_ADMIN = (t) => [
  { href: "/users",     label: t("users"),     Icon: Users, roles: ["admin", "superadmin", "manager"] },
  { href: "/audit",     label: t("audit_trail"),      Icon: Users, roles: ["admin", "superadmin", "manager"] },
  { href: "/settings",  label: t("settings"),       Icon: Settings },
];

// ─── Composant ───────────────────────────────────────────────────────────────
export default function Sidebar() {
  const router       = useRouter();
  const { user, tenant, logout } = useAuth();
  const { t } = useLanguage();
  const accent       = tenant?.color || "#C4962A";
  const initials     = (tenant?.name || "T")
    .split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  function isActive(href) {
    return router.pathname === href || router.pathname.startsWith(href + "/");
  }

  async function handleLogout() {
    await logout();
  }

  return (
    <>
      <style>{`
        .sb {
          width: 220px; min-height: 100vh; flex-shrink: 0;
          background: var(--navy);
          display: flex; flex-direction: column;
          position: sticky; top: 0; height: 100vh;
          font-family: 'Plus Jakarta Sans', sans-serif;
          overflow-y: auto;
        }

        /* ── Logo ── */
        .sb-logo {
          padding: 1.375rem 1.25rem 1.125rem;
          border-bottom: 1px solid rgba(255,255,255,0.06);
          display: flex; align-items: center; gap: 9px;
          text-decoration: none;
        }
        .sb-logo-icon {
          width: 32px; height: 32px;
          background: var(--amber);
          border-radius: 7px;
          display: flex; align-items: center; justify-content: center;
          font-size: 15px; flex-shrink: 0;
        }
        .sb-logo-name {
          font-family: 'Sora', sans-serif;
          font-size: 1.1rem; font-weight: 500;
          color: #fff; letter-spacing: 0.02em;
        }
        .sb-logo-name em { font-style: normal; color: var(--amber-light); }

        /* ── Tenant badge ── */
        .sb-tenant {
          margin: 0.875rem 0.875rem 0;
          padding: 0.625rem 0.75rem;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 8px;
          display: flex; align-items: center; gap: 8px;
        }
        .sb-tenant-av {
          width: 30px; height: 30px; flex-shrink: 0;
          border-radius: 7px;
          background: var(--amber);
          display: flex; align-items: center; justify-content: center;
          font-size: 10px; font-weight: 600; color: #fff;
          font-family: 'Sora', sans-serif;
        }
        .sb-tenant-name {
          font-family: 'Sora', sans-serif;
          font-size: 0.75rem; font-weight: 500;
          color: rgba(255,255,255,0.85);
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .sb-tenant-plan {
          font-family: 'Sora', sans-serif;
          font-size: 0.62rem; font-weight: 400;
          color: rgba(255,255,255,0.45);
          letter-spacing: 0.05em; text-transform: uppercase;
          margin-top: 1px;
        }

        /* ── Sections nav ── */
        .sb-section-label {
          padding: 1rem 1.25rem 0.3rem;
          font-size: 0.65rem; font-weight: 600;
          letter-spacing: 0.1em; text-transform: uppercase;
          color: rgba(255,255,255,0.25);
          font-family: 'Plus Jakarta Sans', sans-serif;
        }
        .sb-nav { padding: 0 0.625rem; }

        /* ── Nav items ── */
        .sb-item {
          display: flex; align-items: center; gap: 9px;
          padding: 9px 11px; border-radius: 8px;
          margin-bottom: 2px; cursor: pointer;
          text-decoration: none;
          transition: background 0.15s, color 0.15s;
          font-size: 12px; font-weight: 400;
          font-family: 'Plus Jakarta Sans', sans-serif;
          color: rgba(255,255,255,0.5);
          position: relative;
          stroke-width: 1.3px;
        }
        .sb-item:hover {
          background: rgba(255,255,255,0.06);
          color: rgba(255,255,255,0.82);
        }
        .sb-item.active {
          background: rgba(196,134,42,0.15);
          color: var(--amber-light);
          font-weight: 500;
        }
        .sb-item svg {
          stroke-width: 1.3px;
        }

        /* ── Séparateur ── */
        .sb-divider {
          margin: 0.75rem 1.25rem;
          height: 1px;
          background: rgba(255,255,255,0.06);
        }

        /* ── Profil utilisateur ── */
        .sb-user {
          margin-top: auto;
          padding: 1rem;
          border-top: 1px solid rgba(255,255,255,0.06);
        }
        .sb-user-card {
          display: flex; align-items: center; gap: 9px;
          padding: 9px 10px; border-radius: 8px;
          background: rgba(255,255,255,0.04);
          margin-bottom: 8px;
        }
        .sb-user-av {
          width: 30px; height: 30px; flex-shrink: 0;
          border-radius: 7px;
          background: var(--amber);
          display: flex; align-items: center; justify-content: center;
          font-size: 11px; font-weight: 700; color: #fff;
          font-family: 'Sora', sans-serif;
        }
        .sb-user-name {
          font-size: 12px; font-weight: 500;
          font-family: 'Plus Jakarta Sans', sans-serif;
          color: rgba(255,255,255,0.82);
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .sb-user-role {
          font-size: 10px; font-weight: 400;
          font-family: 'Plus Jakarta Sans', sans-serif;
          color: rgba(255,255,255,0.45);
          letter-spacing: 0.05em; text-transform: capitalize;
          margin-top: 1px;
        }

        /* ── Bouton logout ── */
        .sb-logout {
          display: flex; align-items: center; gap: 8px;
          width: 100%; padding: 9px 11px;
          border-radius: 8px; border: none; cursor: pointer;
          background: transparent;
          color: rgba(255,255,255,0.35);
          font-size: 12px; font-weight: 500;
          font-family: 'Plus Jakarta Sans', sans-serif;
          transition: background 0.15s, color 0.15s;
          text-align: left;
        }
        .sb-logout:hover {
          background: rgba(181,60,46,0.12);
          color: #E07060;
        }

        /* ── Indicateur RLS ── */
        .sb-rls {
          margin: 0 0.875rem 0.75rem;
          padding: 7px 10px;
          background: rgba(46,204,122,0.08);
          border: 1px solid rgba(46,204,122,0.15);
          border-radius: 7px;
          display: flex; align-items: center; gap: 6px;
          font-family: 'JetBrains Mono', monospace;
        }
        .sb-rls-dot {
          width: 5px; height: 5px; border-radius: 50%;
          background: #2ECC7A; flex-shrink: 0;
          box-shadow: 0 0 6px #2ECC7A;
          animation: pulse 2s ease infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.45; }
        }
        .sb-rls-txt {
          font-size: 10px; font-weight: 500;
          color: rgba(255,255,255,0.3);
          letter-spacing: 0.04em;
          font-family: 'JetBrains Mono', monospace;
        }
      `}</style>

      <aside className="sb">

        {/* ── Logo ── */}
        <Link href="/dashboard" className="sb-logo">
          <div className="sb-logo-name">Tender<em>AI</em></div>
        </Link>

        {/* ── Tenant ── */}
        {tenant && (
          <div className="sb-tenant">
            <div className="sb-tenant-av">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div className="sb-tenant-name">{tenant.name}</div>
              <div className="sb-tenant-plan">{tenant.plan || "tenant"}</div>
            </div>
          </div>
        )}

        {/* ── Nav principale ── */}
        <div className="sb-section-label">{t("navigation")}</div>
        <nav className="sb-nav">
          {getNAV_MAIN(t).map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={`sb-item ${isActive(href) ? "active" : ""}`}>
              <Icon size={15} />
              {label}
              {isActive(href) && <ChevronRight size={12} style={{ marginLeft: "auto", opacity: 0.5 }} />}
            </Link>
          ))}
        </nav>

        {/* ── Nav admin ── */}
        {["admin", "superadmin", "manager"].includes(user?.role) && (
          <>
            <div className="sb-section-label">{t("administration")}</div>
            <nav className="sb-nav">
              {getNAV_ADMIN(t).map(({ href, label, Icon, roles }) => {
                // Show item if no roles property (always visible) OR user's role is in allowed roles
                const hasAccess = !roles || roles.includes(user?.role);
                return hasAccess ? (
                  <Link key={href} href={href} className={`sb-item ${isActive(href) ? "active" : ""}`}>
                    <Icon size={15} />
                    {label}
                    {isActive(href) && <ChevronRight size={12} style={{ marginLeft: "auto", opacity: 0.5 }} />}
                  </Link>
                ) : null;
              })}
            </nav>
          </>
        )}

        {/* ── Spacer ── */}
        <div style={{ flex: 1 }} />

        {/* ── Status Indicator ── */}
        <div className="sb-rls">
          <div className="sb-rls-dot" />
          <span className="sb-rls-txt">Active</span>
        </div>

        {/* ── Profil + Logout ── */}
        <div className="sb-user">
          {user && (
            <div className="sb-user-card">
              <div className="sb-user-av">
                {(user.full_name || "U").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="sb-user-name">{user.full_name}</div>
                <div className="sb-user-role">{user.role}</div>
              </div>
            </div>
          )}
          <button className="sb-logout" onClick={handleLogout}>
            <LogOut size={14} />
            {t("logout")}
          </button>
        </div>

      </aside>
    </>
  );
}
