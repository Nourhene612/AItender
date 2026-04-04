// =============================================================================
// pages/users.jsx — Gestion des utilisateurs (Admin/Manager)
// Premium B2B SaaS Design — Updated 2024
// =============================================================================

import Head from "next/head";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { getPageNamespaces } from "../lib/i18n-namespaces";
import { withAuth } from "../lib/withAuth";
import { getUsers, createUser, updateUser, deleteUser, getRoles } from "../lib/api";
import Sidebar from "../components/Sidebar";
import {
  Users, Plus, Search, Filter, Trash2, ToggleRight, ToggleLeft,
  X, Mail, Shield, Calendar, AlertCircle, Loader,
} from "lucide-react";

// ─── Design tokens ────────────────────────────────────────────────────────────
const T = {
  cream:   "var(--cream)",
  surface: "#FFFFFF",
  navy:    "var(--navy)",
  amber:   "var(--amber)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border:  "var(--border)",
  success: "var(--success)",
  warning: "var(--warning)",
  danger:  "var(--danger)",
  successBg: "var(--success-bg)",
  warningBg: "var(--warning-bg)",
  dangerBg: "var(--danger-bg)",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmtDate(s) {
  if (!s) return "—";
  return new Date(s).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function getInitials(name) {
  if (!name) return "—";
  return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
}

const ROLE_COLORS = {
  superadmin:  { bg: "#B53C2E", text: "#fff" },
  admin:       { bg: "#1E5FA8", text: "#fff" },
  manager:     { bg: "#B07D1A", text: "#fff" },
  analyst:     { bg: "#1F7A4D", text: "#fff" },
  contributor: { bg: "#6F6F6C", text: "#fff" },
  viewer:      { bg: "#6F6F6C", text: "#fff" },
};

function UserAvatar({ name, role }) {
  return (
    <div style={{
      width: "36px",
      height: "36px",
      borderRadius: "8px",
      background: "var(--navy)",
      color: "#fff",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: "11px",
      fontWeight: 700,
      flexShrink: 0,
      fontFamily: "'Sora', sans-serif",
    }}>
      {getInitials(name)}
    </div>
  );
}

function RoleBadge({ role }) {
  return (
    <span style={{
      display: "inline-block",
      padding: "3px 8px",
      borderRadius: "4px",
      fontSize: "9px",
      fontWeight: 600,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      color: "#fff",
      background: "var(--navy)",
      whiteSpace: "nowrap",
      fontFamily: "'JetBrains Mono', monospace",
    }}>
      {role || "—"}
    </span>
  );
}

function StatusIndicator({ active }) {
  const { t } = useTranslation(['users', 'common']);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
      <div style={{
        width: "8px",
        height: "8px",
        borderRadius: "50%",
        background: active ? T.success : T.textMuted,
      }} />
      <span style={{
        fontSize: "12px",
        fontWeight: 500,
        color: active ? T.success : T.textMuted,
      }}>
        {active ? t("users:statuses.active") : t("users:statuses.inactive")}
      </span>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
function UsersPage() {
  const { user, tenant } = useAuth();
  const { t } = useTranslation(['users', 'common']);
  const accent = tenant?.color || T.amber;

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [actionLoading, setActionLoading] = useState({});

  // Check access
  const userRole = user?.role?.name || user?.role;
  const hasAccess = ["admin", "superadmin", "manager"].includes(userRole);

  useEffect(() => {
    if (hasAccess) load();
  }, [hasAccess]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [usersData, rolesData] = await Promise.all([
        getUsers({ limit: 100 }),
        getRoles({ limit: 100 }),
      ]);
      setUsers(Array.isArray(usersData) ? usersData : (usersData.items || []));
      setRoles(Array.isArray(rolesData) ? rolesData : (rolesData.items || []));
    } catch (err) {
      setError(err?.response?.data?.detail || t("errors:operations.load_error"));
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleStatus(userId, currentStatus) {
    const key = `toggle-${userId}`;
    setActionLoading({ ...actionLoading, [key]: true });
    try {
      await updateUser(userId, { is_active: !currentStatus });
      setUsers(users.map(u => u.id === userId ? { ...u, is_active: !currentStatus } : u));
    } catch (err) {
      alert(err?.response?.data?.detail || t("errors:operations.update_error"));
    } finally {
      setActionLoading({ ...actionLoading, [key]: false });
    }
  }

  async function handleDeleteUser(userId) {
    if (!confirm(t("common:messages.delete_confirmation"))) return;
    const key = `delete-${userId}`;
    setActionLoading({ ...actionLoading, [key]: true });
    try {
      await deleteUser(userId);
      setUsers(users.filter(u => u.id !== userId));
    } catch (err) {
      alert(err?.response?.data?.detail || t("errors:operations.delete_error"));
    } finally {
      setActionLoading({ ...actionLoading, [key]: false });
    }
  }

  // Filter users
  const filtered = users.filter(u => {
    const matchSearch = !searchTerm || 
      (u.full_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(searchTerm.toLowerCase());
    const matchRole = !roleFilter || (u.role?.name || u.role) === roleFilter;
    return matchSearch && matchRole;
  });

  if (!hasAccess) {
    return (
      <>
        <Head><title>Accès refusé — TenderAI</title></Head>
        <div style={{ display: "flex", minHeight: "100vh", background: T.cream }}>
          <Sidebar />
          <main style={{ flex: 1, padding: "3rem 2.5rem", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ textAlign: "center", maxWidth: "400px" }}>
              <Shield size={48} color={T.textMuted} style={{ margin: "0 auto 20px", opacity: 0.4 }} />
              <h1 style={{ fontSize: "28px", fontWeight: 600, color: T.textPrimary, marginBottom: "10px", fontFamily: "'Sora', sans-serif" }}>Accès refusé</h1>
              <p style={{ fontSize: "14px", color: T.textMuted, marginBottom: "20px" }}>
                Vous n'avez pas les permissions pour accéder à cette page.
              </p>
              <Link href="/dashboard" style={{ fontSize: "13px", color: accent, fontWeight: 600, textDecoration: "none" }}>
                Retour au tableau de bord →
              </Link>
            </div>
          </main>
        </div>
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Utilisateurs — TenderAI</title>

      </Head>

      <style>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh", background: T.cream, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <Sidebar />

        <main style={{ flex: 1, overflowY: "auto", padding: "32px" }}>
          <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
            
            {/* Header */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "20px", marginBottom: "32px" }}>
              <div>
                <p style={{ fontSize: "10px", fontWeight: 600, fontFamily: "'Sora', sans-serif", color: accent, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "8px" }}>
                  Gestion
                </p>
                <h1 style={{ fontSize: "24px", fontWeight: 500, fontFamily: "'Sora', sans-serif", color: T.textPrimary, letterSpacing: "-0.01em", margin: "0 0 8px 0" }}>{t("users")}</h1>
                <p style={{ fontSize: "14px", color: T.textSecondary, margin: 0 }}>
                  {t("manage_users")} {tenant?.name || "votre organisation"}
                </p>
              </div>
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px", marginBottom: "32px" }}>
              <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "12px", padding: "20px", transition: "all 0.15s" }} 
                   onMouseEnter={e => e.currentTarget.style.borderColor = accent}
                   onMouseLeave={e => e.currentTarget.style.borderColor = T.border}>
                <div style={{ width: "40px", height: "40px", borderRadius: "8px", background: "rgba(30, 124, 90, 0.1)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px" }}>
                  <Users size={20} color={T.success} />
                </div>
                <div style={{ fontSize: "11px", fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "0.05em", color: T.textMuted, marginBottom: "8px", textTransform: "uppercase" }}>Total</div>
                <div style={{ fontSize: "28px", fontWeight: 500, fontFamily: "'Sora', sans-serif", color: T.textPrimary }}>{users.length}</div>
              </div>
              <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "12px", padding: "20px", transition: "all 0.15s" }}
                   onMouseEnter={e => e.currentTarget.style.borderColor = accent}
                   onMouseLeave={e => e.currentTarget.style.borderColor = T.border}>
                <div style={{ width: "40px", height: "40px", borderRadius: "8px", background: T.successBg, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px" }}>
                  <Users size={20} color={T.success} />
                </div>
                <div style={{ fontSize: "11px", fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "0.05em", color: T.textMuted, marginBottom: "8px", textTransform: "uppercase" }}>Actifs</div>
                <div style={{ fontSize: "28px", fontWeight: 500, fontFamily: "'Sora', sans-serif", color: T.textPrimary }}>{users.filter(u => u.is_active).length}</div>
              </div>
              <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "12px", padding: "20px", transition: "all 0.15s" }}
                   onMouseEnter={e => e.currentTarget.style.borderColor = accent}
                   onMouseLeave={e => e.currentTarget.style.borderColor = T.border}>
                <div style={{ width: "40px", height: "40px", borderRadius: "8px", background: "rgba(184, 50, 50, 0.1)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px" }}>
                  <Users size={20} color={T.danger} />
                </div>
                <div style={{ fontSize: "11px", fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "0.05em", color: T.textMuted, marginBottom: "8px", textTransform: "uppercase" }}>Inactifs</div>
                <div style={{ fontSize: "28px", fontWeight: 500, fontFamily: "'Sora', sans-serif", color: T.textPrimary }}>{users.filter(u => !u.is_active).length}</div>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div style={{
                display: "flex", alignItems: "center", gap: "12px",
                padding: "12px 16px", marginBottom: "20px",
                background: T.dangerBg, border: `1px solid rgba(181,60,46,0.3)`,
                borderRadius: "8px",
              }}>
                <AlertCircle size={18} color={T.danger} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: "13px", color: T.danger, flex: 1 }}>{error}</span>
                <button onClick={load} style={{ fontSize: "12px", fontWeight: 600, color: T.danger, background: "none", border: "none", cursor: "pointer" }}>
                  Réessayer
                </button>
              </div>
            )}

            {/* Search & Filter */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 200px", gap: "12px", marginBottom: "20px" }}>
              <div style={{ position: "relative" }}>
                <Search size={16} color={T.textMuted} style={{ position: "absolute", left: "12px", top: "11px", pointerEvents: "none" }} />
                <input
                  type="text"
                  placeholder={t("search_name_email")}
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  style={{
                    width: "100%", padding: "10px 12px 10px 40px", borderRadius: "8px",
                    border: `1px solid ${T.border}`, fontSize: "14px", background: T.surface,
                    fontFamily: "'Plus Jakarta Sans', sans-serif", outline: "none",
                    transition: "border-color 0.2s",
                  }}
                  onFocus={e => e.target.style.borderColor = accent}
                  onBlur={e => e.target.style.borderColor = T.border}
                />
              </div>
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                style={{
                  height: "42px", padding: "10px 12px", borderRadius: "8px",
                  border: `1px solid #E5E5E3`, fontSize: "14px", background: T.surface,
                  fontFamily: "'Plus Jakarta Sans', sans-serif", outline: "none",
                  transition: "border-color 0.2s",
                }}
                onFocus={e => e.target.style.borderColor = accent}
                onBlur={e => e.target.style.borderColor = T.border}
              >
                <option value="">{t("all_roles")}</option>
                {roles.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
              </select>
            </div>

            {/* Table */}
            <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "10px", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)" }}>
              {/* Header */}
              {!loading && filtered.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr 1fr", gap: "12px", padding: "16px 20px", borderBottom: `1px solid ${T.border}`, background: T.cream, fontSize: "10px", fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "0.08em", color: T.textMuted, textTransform: "uppercase" }}>
                  <div>{t("user")}</div>
                  <div>{t("email")}</div>
                  <div>{t("role")}</div>
                  <div>{t("status")}</div>
                  <div>{t("created")}</div>
                  <div style={{ textAlign: "right" }}>{t("actions")}</div>
                </div>
              )}

              {/* Loading */}
              {loading && (
                <div style={{ padding: "32px", textAlign: "center" }}>
                  <Loader size={24} color={T.textMuted} style={{ animation: "spin 1s linear infinite", margin: "0 auto" }} />
                </div>
              )}

              {/* Empty */}
              {!loading && filtered.length === 0 && (
                <div style={{ padding: "48px 32px", textAlign: "center" }}>
                  <Users size={40} color={T.textMuted} style={{ margin: "0 auto 12px", opacity: 0.5 }} />
                  <p style={{ fontSize: "14px", fontWeight: 500, color: T.textPrimary, margin: "0 0 4px 0" }}>
                    {searchTerm || roleFilter ? t("no_user_found") : t("no_user")}
                  </p>
                  <p style={{ fontSize: "12px", color: T.textMuted }}>
                    {searchTerm || roleFilter ? t("update_filters") : t("create_user_start")}
                  </p>
                </div>
              )}

              {/* Rows */}
              {!loading && filtered.map((u, i) => (
                <div
                  key={u.id}
                  style={{
                    display: "grid", gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr 1fr", gap: "12px", padding: "1.1rem 1.5rem",
                    borderBottom: i < filtered.length - 1 ? `1px solid ${T.border}` : "none",
                    alignItems: "center",
                    transition: "background 0.15s",
                    background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)",
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = "rgba(0,0,0,0.02)"}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)"}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <UserAvatar name={u.full_name} role={u.role?.name || u.role} />
                    <div style={{ fontSize: "14px", fontWeight: 600, color: T.textPrimary, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{u.full_name || "—"}</div>
                  </div>
                  <div style={{ fontSize: "13px", fontFamily: "'JetBrains Mono', monospace", color: T.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}</div>
                  <RoleBadge role={u.role?.name || u.role} />
                  <StatusIndicator active={u.is_active} />
                  <div style={{ fontSize: "12px", fontFamily: "'JetBrains Mono', monospace", color: T.textMuted }}>{fmtDate(u.created_at)}</div>
                  <div style={{ display: "flex", gap: "4px", justifyContent: "flex-end" }}>
                    <button
                      onClick={() => handleToggleStatus(u.id, u.is_active)}
                      disabled={actionLoading[`toggle-${u.id}`]}
                      title={u.is_active ? "Désactiver" : "Activer"}
                      style={{
                        padding: "4px 6px", borderRadius: "4px", border: `1px solid ${T.border}`, background: T.cream,
                        cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                        opacity: actionLoading[`toggle-${u.id}`] ? 0.5 : 1,
                        transition: "all 0.15s",
                      }}
                      onMouseEnter={e => !actionLoading[`toggle-${u.id}`] && (e.target.style.borderColor = accent)}
                      onMouseLeave={e => e.target.style.borderColor = T.border}
                    >
                      {actionLoading[`toggle-${u.id}`] ? (
                        <Loader size={13} style={{ animation: "spin 0.8s linear infinite" }} />
                      ) : u.is_active ? (
                        <ToggleRight size={14} color={T.success} />
                      ) : (
                        <ToggleLeft size={14} color={T.textMuted} />
                      )}
                    </button>

                    <button
                      onClick={() => handleDeleteUser(u.id)}
                      disabled={actionLoading[`delete-${u.id}`]}
                      title="Supprimer"
                      style={{
                        padding: "4px 6px", borderRadius: "4px", border: `1px solid rgba(181,60,46,0.3)`, background: T.dangerBg,
                        cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                        opacity: actionLoading[`delete-${u.id}`] ? 0.5 : 1,
                        transition: "all 0.15s",
                      }}
                      onMouseEnter={e => !actionLoading[`delete-${u.id}`] && (e.target.style.borderColor = T.danger)}
                      onMouseLeave={e => e.target.style.borderColor = "rgba(181,60,46,0.3)"}
                    >
                      {actionLoading[`delete-${u.id}`] ? (
                        <Loader size={13} style={{ animation: "spin 0.8s linear infinite" }} />
                      ) : (
                        <Trash2 size={13} color={T.danger} />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            {!loading && (
              <div style={{ marginTop: "16px", fontSize: "13px", color: T.textMuted, textAlign: "right" }}>
                {filtered.length} utilisateur{filtered.length !== 1 ? "s" : ""}
              </div>
            )}
          </div>
        </main>
      </div>
    </>
  );
}

export const getServerSideProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'fr',
      getPageNamespaces('users')
    )),
  },
});

export default withAuth(UsersPage);
