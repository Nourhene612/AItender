// =============================================================================
// pages/audit.jsx — JOURNAL D'AUDIT
// Premium B2B SaaS Design — Updated 2024
// =============================================================================

import Head from "next/head";
import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { getPageNamespaces } from "../lib/i18n-namespaces";
import { withAuth } from "../lib/withAuth";
import { getAuditLogs } from "../lib/api";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";

import Sidebar from "../components/Sidebar";
import { ClipboardList, AlertCircle, Loader, Search, FileText, User, File, Shield, Settings } from "lucide-react";

// ─── Design tokens ────────────────────────────────────────────────────────────
const T = {
  bg:      "#F9F9F8",
  surface: "#FFFFFF",
  accent:  "#C4962A",
  border:  "#E5E5E3",
  ink:     "#111110",
  muted:   "#6F6F6C",
  success: "#1F7A4D",
  warn:    "#B07D1A",
  danger:  "#B53C2E",
  successBg:"rgba(31,122,77,0.08)",
  warnBg:  "rgba(176,125,26,0.08)",
  dangerBg:"rgba(181,60,46,0.08)",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmtDate(date) {
  if (!date) return "—";
  return format(new Date(date), "dd MMM yyyy · HH:mm:ss", { locale: fr });
}

function fmtRelative(date) {
  if (!date) return "—";
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: fr });
}

// ─── Main component ──────────────────────────────────────────────────────────
function AuditPage() {
  const { user } = useAuth();
  const { t } = useTranslation(['audit', 'common']);

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("");

  // Helper function with translations
  const getActionColor = (action) => {
    switch (action?.toUpperCase()) {
      case "CREATE":
        return { bg: T.successBg, text: T.success, label: t("audit:actions.create") };
      case "UPDATE":
        return { bg: "rgba(30,95,168,0.08)", text: "#1E5FA8", label: t("audit:actions.update") };
      case "DELETE":
        return { bg: T.dangerBg, text: T.danger, label: t("audit:actions.delete") };
      case "LOGIN":
        return { bg: "rgba(31,122,77,0.08)", text: T.success, label: t("audit:actions.login") };
      default:
        return { bg: "rgba(111,111,108,0.08)", text: T.muted, label: action };
    }
  };

  // Helper function to get resource icon
  const getResourceIcon = (resourceType) => {
    if (!resourceType) return null;
    const iconProps = { size: 16, style: { minWidth: 16 } };
    switch (resourceType?.toLowerCase()) {
      case "document":
        return <FileText {...iconProps} />;
      case "user":
        return <User {...iconProps} />;
      case "role":
        return <Shield {...iconProps} />;
      case "settings":
        return <Settings {...iconProps} />;
      default:
        return <File {...iconProps} />;
    }
  };

  // Load logs on component mount and when action filter changes
  useEffect(() => {
    loadLogs();
  }, [actionFilter]);

  async function loadLogs() {
    try {
      setLoading(true);
      setError(null);
      const params = { page: 1, page_size: 100 };
      if (actionFilter) params.action = actionFilter;
      const data = await getAuditLogs(params);
      setLogs(Array.isArray(data) ? data : data.items || []);
    } catch (err) {
      setError(err?.response?.data?.detail || t("audit:loading_error"));
    } finally {
      setLoading(false);
    }
  }

  // Filter logs by search query
  const filteredLogs = logs.filter(log => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      log.action?.toLowerCase().includes(q) ||
      log.resource_type?.toLowerCase().includes(q) ||
      log.performed_by?.toLowerCase().includes(q) ||
      log.resource_id?.toLowerCase().includes(q)
    );
  });

  const ACTION_FILTERS = [
    { value: "", label: t("audit:filters.all_actions") },
    { value: "create", label: t("audit:filters.creations") },
    { value: "update", label: t("audit:filters.modifications") },
    { value: "delete", label: t("audit:filters.deletions") },
    { value: "login", label: t("audit:filters.connections") },
  ];

  return (
    <>
      <Head>
        <title>Journal d'audit — TenderAI</title>
      </Head>

      <style>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh", background: T.bg, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <Sidebar />

        <main style={{ flex: 1, overflowY: "auto", padding: "32px" }}>
          <div style={{ maxWidth: "1200px", margin: "0 auto" }}>

            {/* Header */}
            <div style={{ marginBottom: "3rem" }}>
              <h1 style={{ fontSize: "2.5rem", fontWeight: 700, color: "#111110", letterSpacing: "-0.02em", margin: "0 0 10px 0" }}>
                Journal d'audit
              </h1>
              <p style={{ fontSize: "16px", color: "#6F6F6C", margin: 0, fontWeight: 500 }}>
                Historique complet de vos activités dans {user?.org_name || "votre organisation"}
              </p>
            </div>

            {/* Info Banner */}
            <div style={{
              display: "flex", gap: "12px", padding: "12px 16px",
              background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)",
              borderRadius: "8px", marginBottom: "24px",
            }}>
              <AlertCircle size={18} color="#3B82F6" style={{ flexShrink: 0, marginTop: "2px" }} />
              <div>
                <p style={{ fontSize: "13px", fontWeight: 600, color: "#1E40AF", margin: "0 0 4px 0" }}>
                  Rétention des logs
                </p>
                <p style={{ fontSize: "12px", color: "#1E40AF", margin: 0 }}>
                  Les logs sont conservés pendant 90 jours.
                </p>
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
                <button
                  onClick={loadLogs}
                  style={{
                    fontSize: "12px", fontWeight: 600, color: T.danger,
                    background: "none", border: "none", cursor: "pointer",
                  }}
                >
                  Réessayer
                </button>
              </div>
            )}

            {/* Search & Filter Controls */}
            <div style={{ marginBottom: "24px" }}>
              {/* Search */}
              <div style={{ marginBottom: "16px" }}>
                <div style={{ position: "relative" }}>
                  <Search size={16} color={T.muted} style={{ position: "absolute", left: "12px", top: "11px", pointerEvents: "none" }} />
                  <input
                    type="text"
                    placeholder="Rechercher par action, ressource ou utilisateur..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    style={{
                      width: "100%", padding: "10px 12px 10px 40px", borderRadius: "8px",
                      border: `1px solid ${T.border}`, fontSize: "13px", background: T.surface,
                      fontFamily: "'Plus Jakarta Sans', sans-serif", outline: "none",
                      transition: "border-color 0.2s",
                    }}
                    onFocus={e => e.target.style.borderColor = T.accent}
                    onBlur={e => e.target.style.borderColor = T.border}
                  />
                </div>
              </div>

                {/* Action Filter Pills */}
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {ACTION_FILTERS.map(f => (
                  <button
                    key={f.value}
                    onClick={() => setActionFilter(f.value)}
                    style={{
                      padding: "10px 18px", borderRadius: "8px", border: "none",
                      fontSize: "14px", fontWeight: 700,
                      background: actionFilter === f.value ? T.accent : T.surface,
                      color: actionFilter === f.value ? "#fff" : T.ink,
                      border: `1px solid ${actionFilter === f.value ? T.accent : T.border}`,
                      cursor: "pointer",
                      transition: "all 0.2s",
                      boxShadow: actionFilter === f.value ? "0 2px 8px rgba(196,134,42,0.2)" : "none",
                      height: "40px",
                    }}
                    onMouseEnter={e => !actionFilter === f.value && (e.target.style.borderColor = T.accent)}
                    onMouseLeave={e => !actionFilter === f.value && (e.target.style.borderColor = T.border)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stats */}
            {!loading && logs.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "28px" }}>
                <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "10px", padding: "20px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
                  <div style={{ color: T.muted, fontSize: "13px", fontWeight: 700, textTransform: "uppercase", marginBottom: "10px", letterSpacing: "0.05em" }}>Créations</div>
                  <div style={{ fontSize: "24px", fontWeight: 700, color: T.success }}>{logs.filter(l => l.action?.toUpperCase() === "CREATE").length}</div>
                </div>
                <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "10px", padding: "20px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
                  <div style={{ color: T.muted, fontSize: "13px", fontWeight: 700, textTransform: "uppercase", marginBottom: "10px", letterSpacing: "0.05em" }}>Modifications</div>
                  <div style={{ fontSize: "24px", fontWeight: 700, color: "#1E5FA8" }}>{logs.filter(l => l.action?.toUpperCase() === "UPDATE").length}</div>
                </div>
                <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "10px", padding: "20px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
                  <div style={{ color: T.muted, fontSize: "13px", fontWeight: 700, textTransform: "uppercase", marginBottom: "10px", letterSpacing: "0.05em" }}>Suppressions</div>
                  <div style={{ fontSize: "24px", fontWeight: 700, color: T.danger }}>{logs.filter(l => l.action?.toUpperCase() === "DELETE").length}</div>
                </div>
                <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "10px", padding: "20px", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
                  <div style={{ color: T.muted, fontSize: "13px", fontWeight: 700, textTransform: "uppercase", marginBottom: "10px", letterSpacing: "0.05em" }}>Total</div>
                  <div style={{ fontSize: "24px", fontWeight: 700, color: T.accent }}>{logs.length}</div>
                </div>
              </div>
            )}

            {/* Log List */}
            <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "10px", overflow: "hidden" }}>
              {/* Loading */}
              {loading && (
                <div style={{ padding: "48px 32px", textAlign: "center" }}>
                  <Loader size={24} color={T.muted} style={{ animation: "spin 1s linear infinite", margin: "0 auto" }} />
                </div>
              )}

              {/* Empty */}
              {!loading && filteredLogs.length === 0 && (
                <div style={{ padding: "48px 32px", textAlign: "center" }}>
                  <ClipboardList size={40} color={T.muted} style={{ margin: "0 auto 12px", opacity: 0.5 }} />
                  <p style={{ fontSize: "14px", fontWeight: 500, color: T.ink, margin: "0 0 4px 0" }}>
                    {searchQuery ? "Aucun log trouvé" : "Aucune activité enregistrée"}
                  </p>
                  <p style={{ fontSize: "12px", color: T.muted }}>
                    {searchQuery ? "Essayez une autre recherche" : "L'historique apparaîtra ici"}
                  </p>
                </div>
              )}

              {/* Log rows */}
              {!loading && filteredLogs.map((log, i) => {
                const actionInfo = getActionColor(log.action);
                return (
                  <div
                    key={log.id || i}
                    style={{
                      display: "grid", gridTemplateColumns: "40px 1fr 1fr 1fr 120px", gap: "18px", padding: "18px 24px",
                      borderBottom: i < filteredLogs.length - 1 ? `1px solid ${T.border}` : "none",
                      alignItems: "center",
                      transition: "background 0.15s",
                      background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)",
                      minHeight: "70px",
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(0,0,0,0.02)"}
                    onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)"}
                  >
                    {/* Timeline dot */}
                    <div style={{ display: "flex", justifyContent: "center" }}>
                      <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: actionInfo.text, boxShadow: `0 0 8px ${actionInfo.text}40` }} />
                    </div>

                    {/* Action badge + resource */}
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ paddingTop: "4px", paddingBottom: "4px", paddingLeft: "10px", paddingRight: "10px", borderRadius: "6px", fontSize: "12px", fontWeight: 700, background: actionInfo.bg, color: actionInfo.text, textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>
                        {actionInfo.label}
                      </span>
                      {log.resource_type && (
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", color: T.muted }}>
                          {getResourceIcon(log.resource_type)}
                          <span style={{ fontSize: "12px", fontWeight: 500 }}>{log.resource_type}</span>
                        </div>
                      )}
                    </div>

                    {/* Resource name */}
                    <div>
                      <p style={{ fontSize: "15px", fontWeight: 600, color: T.ink, margin: "0 0 3px 0" }}>
                        {log.resource_id ? log.resource_id.slice(0, 12) : "—"}
                      </p>
                      {log.resource_type && (
                        <p style={{ fontSize: "13px", color: T.muted, margin: 0, fontWeight: 500 }}>{log.resource_type}</p>
                      )}
                    </div>

                    {/* User */}
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: T.accent + "20", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <User size={14} color={T.accent} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontSize: "14px", fontWeight: 600, color: T.ink, margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {log.performed_by || "Système"}
                        </p>
                        <p style={{ fontSize: "13px", color: "#6F6F6C", margin: 0, fontWeight: 500 }}>
                          {fmtRelative(log.timestamp)}
                        </p>
                      </div>
                    </div>

                    {/* Timestamp */}
                    <div style={{ textAlign: "right" }}>
                      <p style={{ fontSize: "13px", color: T.muted, margin: 0, whiteSpace: "nowrap" }}>
                        {fmtDate(log.timestamp)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Summary */}
            {!loading && filteredLogs.length > 0 && (
              <div style={{ marginTop: "20px", fontSize: "14px", color: T.muted, textAlign: "center", fontWeight: 500 }}>
                Affichage de {filteredLogs.length} entrées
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
      getPageNamespaces('audit')
    )),
  },
});

export default withAuth(AuditPage);
