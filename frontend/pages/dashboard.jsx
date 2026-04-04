// =============================================================================
// pages/dashboard.jsx — Tableau de bord TenderAI
// =============================================================================
//
// Design : Corporate light — navy #0F1B35 · or #C4962A · fond #F7F6F3
// Typographie : Playfair Display + Plus Jakarta Sans
//
// API utilisée (backend réel) :
//   GET /api/v1/me/documents/stats → stats globales
//   GET /api/v1/me/documents?limit=5&ordering=-created_at → documents récents
//
// ISOLATION RLS :
//   Le backend applique SET LOCAL app.current_tenant = '<tenant_id_du_jwt>'
//   → chaque utilisateur voit UNIQUEMENT les données de son organisation
//
// =============================================================================

import Head from "next/head";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { getPageNamespaces } from "../lib/i18n-namespaces";
import { withAuth } from "../lib/withAuth";
import { getDocumentStats, getDocuments } from "../lib/api";
import Sidebar from "../components/Sidebar";
import {
  FileText, TrendingUp, CheckSquare, Clock, AlertCircle,
  ArrowRight, RefreshCw, ShieldCheck, ChevronRight, Upload,
} from "lucide-react";

// ─── Design tokens ────────────────────────────────────────────────────────────
const T = {
  navy:    "var(--navy)",
  navyLight: "var(--navy-light)",
  amber:    "var(--amber)",
  amberLight: "var(--amber-light)",
  amberSoft: "var(--amber-soft)",
  cream:   "var(--cream)",
  creamDark: "var(--cream-dark)",
  surface: "#FFFFFF",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border:  "var(--border)",
  success: "var(--success)",
  successBg: "var(--success-bg)",
  warning: "var(--warning)",
  warningBg: "var(--warning-bg)",
  danger:  "var(--danger)",
  dangerBg: "var(--danger-bg)",
  info:    "var(--info)",
  infoBg:  "var(--info-bg)",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmtBudget(n) {
  if (!n) return "—";
  if (n >= 1_000_000) return `€${(n / 1_000_000).toFixed(1)}M`;
  return `€${(n / 1_000).toFixed(0)}K`;
}

function fmtDate(s) {
  if (!s) return "—";
  return new Date(s).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function timeAgo(s) {
  if (!s) return "";
  const diff = Date.now() - new Date(s).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)   return "à l'instant";
  if (m < 60)  return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `il y a ${h}h`;
  return `il y a ${Math.floor(h / 24)}j`;
}

// ─── Statuts ─────────────────────────────────────────────────────────────────
const STATUS = {
  completed:  { label: "Complété",    color: T.success, bg: T.successBg },
  indexed:    { label: "Indexé",      color: T.info,    bg: T.infoBg },
  processing: { label: "En cours",    color: T.warn,    bg: T.warnBg },
  uploaded:   { label: "Importé",     color: T.mid,     bg: "rgba(107,101,96,0.08)" },
  pending:    { label: "En attente",  color: T.mid,     bg: "rgba(107,101,96,0.08)" },
};

function StatusBadge({ status, t }) {
  const getStatusLabel = (s) => {
    const labels = {
      completed: t('documents:statuses.completed'),
      indexed: t('documents:statuses.indexed'),
      processing: t('documents:statuses.processing'),
      uploaded: t('documents:statuses.uploaded'),
      pending: t('users:statuses.pending'),
    };
    return labels[s] || labels.pending;
  };
  
  const s = STATUS[status] || STATUS.pending;
  const label = getStatusLabel(status);
  return (
    <span style={{
      padding: "4px 8px", borderRadius: "4px",
      fontSize: "10px", fontWeight: 600,
      letterSpacing: "0.05em", textTransform: "uppercase",
      color: s.color, background: s.bg, whiteSpace: "nowrap",
      fontFamily: "'JetBrains Mono', monospace",
    }}>
      {label}
    </span>
  );
}

// ─── StatCard ─────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, accent, delay = 0 }) {
  return (
    <div style={{
      background: T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: "12px",
      padding: "1.8rem 1.8rem",
      borderTop: `4px solid ${accent}`,
      boxShadow: "0 2px 12px rgba(12,12,11,0.08)",
      animation: `fadeUp 0.45s ease ${delay}s both`,
      transition: "all 0.2s",
      cursor: "default",
      position: "relative",
      overflow: "hidden",
    }}
    onMouseEnter={e => {
      e.currentTarget.style.boxShadow = `0 4px 16px ${accent}15`;
      e.currentTarget.style.transform = "translateY(-2px)";
    }}
    onMouseLeave={e => {
      e.currentTarget.style.boxShadow = "0 2px 8px rgba(12,12,11,0.05)";
      e.currentTarget.style.transform = "translateY(0)";
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "1rem" }}>
        <div style={{
          width: "52px", height: "52px", borderRadius: "12px",
          background: `${accent}12`,
          border: `1px solid ${accent}25`,
          display: "flex", alignItems: "center", justifyContent: "center",
          flexShrink: 0,
        }}>
          <Icon size={24} color={accent} />
        </div>
        {sub && (
          <span style={{
            fontSize: "10px", fontWeight: 700, color: accent,
            background: `${accent}10`, padding: "4px 10px", borderRadius: "20px",
            textTransform: "uppercase", letterSpacing: "0.05em",
          }}>
            {sub}
          </span>
        )}
      </div>
      <div style={{ fontSize: "2.4rem", fontWeight: 700, color: T.ink, lineHeight: 1, marginBottom: "10px", fontFamily: "'Playfair Display', serif" }}>
        {value}
      </div>
      <div style={{ fontSize: "14px", color: T.mid, fontWeight: 500, lineHeight: 1.5 }}>{label}</div>
    </div>
  );
}

// ─── Composant principal ──────────────────────────────────────────────────────
function Dashboard() {
  const { user, tenant } = useAuth();
  const { t } = useTranslation(['dashboard', 'common']);
  const accent = tenant?.color || T.gold;

  const [stats,   setStats]   = useState(null);
  const [docs,    setDocs]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [statsData, docsData] = await Promise.all([
        getDocumentStats(),
        getDocuments({ limit: 5, ordering: "-created_at" }),
      ]);
      setStats(statsData);
      setDocs(Array.isArray(docsData) ? docsData : (docsData.items || []));
    } catch (err) {
      setError(err?.response?.data?.detail || t('messages.load_error'));
    } finally {
      setLoading(false);
    }
  }

  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <Head>
        <title>Tableau de bord — TenderAI</title>
      </Head>

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes spin { to { transform: rotate(360deg); } }
        .doc-row:hover { background: #F4F2EF !important; }
        .retry-btn:hover { background: #F4F2EF !important; }
        * { box-sizing: border-box; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh", background: T.cream, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <Sidebar />

        <main style={{ flex: 1, overflowY: "auto", minWidth: 0, padding: "2.25rem 2.5rem" }}>
          <div style={{ maxWidth: "960px" }}>

            {/* ── En-tête ── */}
            <div style={{ marginBottom: "2.5rem", animation: "fadeIn 0.4s ease" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "20px" }}>
                <div>
                  <p style={{ fontSize: "10px", fontWeight: 600, color: T.amber, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "6px", fontFamily: "'Sora', sans-serif" }}>
                    📊 {t("dashboard")}
                  </p>
                  <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: "32px", fontWeight: 600, color: T.textPrimary, marginBottom: "8px", letterSpacing: "-0.01em" }}>
                    {t("welcome")}, {user?.full_name?.split(" ")[0] || "—"}
                  </h1>
                  <p style={{ fontSize: "15px", color: T.textSecondary, fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {today}
                    {tenant?.name && (
                      <> · Tenant : <span style={{ color: T.amber, fontWeight: 600 }}>{tenant.name}</span></>
                    )}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "10px", flexShrink: 0 }}>
                  <button
                    onClick={load}
                    disabled={loading}
                    style={{
                      display: "flex", alignItems: "center", gap: "7px",
                      padding: "10px 14px", background: T.surface,
                      border: `1px solid ${T.border}`, borderRadius: "8px",
                      fontSize: "12px", fontWeight: 600, color: T.textSecondary, fontFamily: "'Plus Jakarta Sans', sans-serif",
                      cursor: loading ? "not-allowed" : "pointer",
                      transition: "all 0.15s",
                    }}
                    className="retry-btn"
                    onMouseEnter={e => !loading && (e.currentTarget.style.background = T.creamDark)}
                    onMouseLeave={e => e.currentTarget.style.background = T.surface}
                  >
                    <RefreshCw size={13} style={loading ? { animation: "spin 0.8s linear infinite" } : {}} />
                    {t("refresh")}
                  </button>
                </div>
              </div>
            </div>

            {/* Bouton Import */}
            <Link href="/upload">
              <button style={{
                display: "flex", alignItems: "center", gap: "10px",
                padding: "14px 28px", background: T.navy, color: "#fff",
                border: "none", borderRadius: "8px", fontSize: "15px",
                fontWeight: 600, cursor: "pointer", marginBottom: "2.5rem",
                transition: "all 0.2s", fontFamily: "'Sora', sans-serif",
                letterSpacing: "0.04em", boxShadow: "0 2px 8px rgba(15,27,53,0.15)",
                height: "52px",
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = T.navyLight;
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(15,27,53,0.25)";
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = T.navy;
                e.currentTarget.style.boxShadow = "0 2px 8px rgba(15,27,53,0.15)";
              }}
              >
                <Upload size={18} />
                {t("import_tender")}
              </button>
            </Link>

            {/* ── Erreur ── */}
            {error && (
              <div style={{
                display: "flex", alignItems: "center", gap: "12px",
                padding: "12px 14px", marginBottom: "2rem",
                background: T.dangerBg, borderLeft: `3px solid ${T.danger}`,
                borderRadius: "4px", animation: "fadeUp 0.3s ease",
              }}>
                <AlertCircle size={16} color={T.danger} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: "13px", color: T.danger, flex: 1, fontWeight: 500, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{error}</span>
                <button onClick={load} style={{ fontSize: "11px", fontWeight: 600, color: T.danger, background: "none", border: "none", cursor: "pointer", fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {t("retry")}
                </button>
              </div>
            )}

            {/* ── Grille stats ── */}
            {!loading && stats && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "2.5rem" }}>
                <StatCard icon={FileText}    label={t("total_documents")}   value={stats.total ?? 0}  accent={accent} delay={0} />
                <StatCard icon={CheckSquare} label={t("completed_tenders")}   value={stats.completed ?? 0} accent={T.success} delay={0.05} />
                <StatCard icon={Clock}       label={t("processing_documents")}      value={stats.processing ?? 0} accent={T.warn} delay={0.1} />
                <StatCard
                  icon={TrendingUp}
                  label={t("avg_compliance")}
                  value={stats.avg_score ? `${Math.round(stats.avg_score)}%` : "—"}
                  accent={stats.avg_score >= 80 ? T.success : T.warn}
                  sub={stats.total_budget_eur ? fmtBudget(stats.total_budget_eur) : null}
                  delay={0.15}
                />
                {stats.next_deadline && (
                  <StatCard
                    icon={AlertCircle}
                    label={t("next_deadline")}
                    value={`J–${stats.next_deadline.days_remaining}`}
                    sub={stats.next_deadline.ref}
                    accent={stats.next_deadline.days_remaining < 7 ? T.danger : T.warn}
                    delay={0.2}
                  />
                )}
              </div>
            )}

            {/* ── Contenu principal : 2 colonnes ── */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "24px" }}>

              {/* ── Documents récents - TABLE AMÉLIORÉE ── */}
              <div style={{
                background: T.surface, border: `1px solid ${T.border}`,
                borderRadius: "14px", overflow: "hidden",
                boxShadow: "0 2px 8px rgba(12,12,11,0.06)",
                animation: "fadeUp 0.45s ease 0.2s both",
              }}>
                {/* Header */}
                <div style={{ padding: "1.5rem 1.8rem", borderBottom: `1px solid ${T.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", background: `${T.creamDark}` }}>
                  <div>
                    <span style={{ fontFamily: "'Sora', sans-serif", fontSize: "17px", fontWeight: 600, color: T.textPrimary }}>
                      {t("recent_documents")}
                    </span>
                    <p style={{ fontSize: "14px", color: T.textSecondary, marginTop: "4px", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{t("recent_documents_desc")}</p>
                  </div>
                  <Link href="/documents" style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: 600, color: T.amber, textDecoration: "none", padding: "6px 12px", background: `rgba(196,134,42,0.08)`, borderRadius: "6px", transition: "all 0.15s", fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                    onMouseEnter={e => e.currentTarget.style.background = `rgba(196,134,42,0.12)`}
                    onMouseLeave={e => e.currentTarget.style.background = `rgba(196,134,42,0.08)`}
                  >
                    {t("view_all")} <ArrowRight size={13} />
                  </Link>
                </div>

                {/* Tableau - En-têtes */}
                {!loading && docs.length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 0.8fr", gap: "12px", padding: "1.2rem 1.8rem", borderBottom: `1px solid ${T.border}`, background: `${T.creamDark}`, fontWeight: 600, fontSize: "12px", color: T.textMuted, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: "'Sora', sans-serif" }}>
                    <div>{t("name")}</div>
                    <div>{t("status")}</div>
                    <div>{t("score")}</div>
                    <div style={{ textAlign: "right" }}>{t("budget")}</div>
                    <div style={{ textAlign: "center" }}>{t("created")}</div>
                  </div>
                )}

                {/* Skeleton */}
                {loading && [...Array(4)].map((_, i) => (
                  <div key={i} style={{ padding: "1rem 1.5rem", borderBottom: `1px solid ${T.border}`, display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 0.8fr", gap: "12px", alignItems: "center" }}>
                    {[...Array(5)].map((_, j) => (
                      <div key={j} style={{ height: "12px", borderRadius: "4px", background: "#F0EDE9" }} />
                    ))}
                  </div>
                ))}

                {/* Aucun document */}
                {!loading && docs.length === 0 && (
                  <div style={{ padding: "4rem 2rem", textAlign: "center" }}>
                    <FileText size={40} color={T.textMuted} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                    <p style={{ fontSize: "14px", fontWeight: 500, color: T.textPrimary, marginBottom: "4px", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{t("empty_documents")}</p>
                    <p style={{ fontSize: "12px", color: T.textSecondary, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{t("start_importing")}</p>
                  </div>
                )}

                {/* Lignes documents */}
                {!loading && docs.map((doc, i) => (
                  <Link key={doc.id} href={`/documents/${doc.id}`} style={{ textDecoration: "none" }}>
                    <div
                      className="doc-row"
                      style={{
                        padding: "1.2rem 1.8rem",
                        borderBottom: i < docs.length - 1 ? `1px solid ${T.border}` : "none",
                        display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 0.8fr", gap: "12px",
                        alignItems: "center",
                        cursor: "pointer", transition: "all 0.15s",
                        animation: `fadeUp 0.35s ease ${0.1 + i * 0.04}s both`,
                        minHeight: "62px",
                      }}
                    >
                      {/* Nom */}
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                        <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: `rgba(196,134,42,0.08)`, border: `1px solid rgba(196,134,42,0.15)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <FileText size={16} color={T.amber} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: "15px", fontWeight: 600, color: T.textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            {doc.title || doc.filename}
                          </div>
                          <div style={{ fontSize: "13px", color: T.textMuted, fontFamily: "'JetBrains Mono', monospace" }}>
                            {doc.document_metadata?.ref || doc.id?.slice(0, 8)}
                          </div>
                        </div>
                      </div>

                      {/* Statut */}
                      <div>
                        <StatusBadge status={doc.status} t={t} />
                      </div>

                      {/* Score */}
                      <div style={{ fontSize: "15px", fontWeight: 600, color: T.textPrimary, fontFamily: "'JetBrains Mono', monospace" }}>
                        {doc.document_metadata?.compliance_score ? `${doc.document_metadata.compliance_score}%` : "—"}
                      </div>

                      {/* Budget */}
                      <div style={{ fontSize: "15px", fontWeight: 600, color: T.amber, textAlign: "right", fontFamily: "'JetBrains Mono', monospace" }}>
                        {fmtBudget(doc.document_metadata?.budget_eur)}
                      </div>

                      {/* Date */}
                      <div style={{ fontSize: "13px", color: T.textMuted, textAlign: "center", whiteSpace: "nowrap", fontFamily: "'JetBrains Mono', monospace" }}>
                        {fmtDate(doc.created_at)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* ── Colonne droite ── */}
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

                {/* Infos tenant */}
                <div style={{
                  background: `rgba(196,134,42,0.04)`,
                  border: `1px solid rgba(196,134,42,0.1)`,
                  borderRadius: "12px", padding: "22px",
                  boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
                  animation: "fadeUp 0.45s ease 0.25s both",
                }}>
                  <h3 style={{ fontSize: "12px", fontWeight: 600, color: T.textMuted, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "1.2rem", fontFamily: "'Sora', sans-serif" }}>
                    Organisation
                  </h3>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "1.25rem" }}>
                    <div style={{ width: "40px", height: "40px", borderRadius: "8px", background: T.amber, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 700, color: "#fff", flexShrink: 0, fontFamily: "'Sora', sans-serif" }}>
                      {(tenant?.name || "T").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontSize: "15px", fontWeight: 600, color: T.textPrimary, lineHeight: 1.3, fontFamily: "'Sora', sans-serif" }}>{tenant?.name || "—"}</div>
                      <div style={{ fontSize: "12px", color: T.textMuted, fontWeight: 500, fontFamily: "'Sora', sans-serif", textTransform: "uppercase", letterSpacing: "0.04em", marginTop: "2px" }}>{tenant?.subscription_plan || "—"}</div>
                    </div>
                  </div>
                  <div style={{ borderTop: `1px solid rgba(196,134,42,0.1)`, paddingTop: "1rem" }}>
                    {[
                      { label: "Utilisateur", value: user?.full_name || "—", icon: "👤" },
                      { label: "Rôle",        value: user?.role?.name || user?.role || "—", icon: "🔐" },
                    ].map(({ label, value, icon }) => (
                      <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBlock: "9px", fontSize: "13px", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        <span style={{ color: T.textSecondary, fontWeight: 500 }}>{icon} {label}</span>
                        <span style={{ fontWeight: 600, color: T.textPrimary, fontFamily: "'Sora', sans-serif" }}>{value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions rapides */}
                <div style={{
                  background: T.surface, border: `1px solid ${T.border}`,
                  borderRadius: "12px", padding: "22px",
                  boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
                  animation: "fadeUp 0.45s ease 0.3s both",
                }}>
                  <h3 style={{ fontSize: "12px", fontWeight: 600, color: T.textMuted, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "16px", fontFamily: "'Sora', sans-serif" }}>
                    Actions
                  </h3>
                  {[
                    { href: "/documents", label: "Mes documents", icon: FileText, badge: null },
                    ...(["admin", "superadmin", "manager"].includes(user?.role?.name || user?.role) ? [{ href: "/users", label: "Utilisateurs", icon: CheckSquare, badge: "Admin" }] : []),
                  ].map(({ href, label, icon: Icon, badge }) => (
                    <Link key={href} href={href} style={{ textDecoration: "none" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "8px", cursor: "pointer", transition: "all 0.15s", marginBottom: "8px", background: "transparent", fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                        onMouseEnter={e => {
                          e.currentTarget.style.background = `rgba(196,134,42,0.08)`;
                          e.currentTarget.style.transform = "translateX(4px)";
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.background = "transparent";
                          e.currentTarget.style.transform = "translateX(0)";
                        }}>
                        <Icon size={17} color={T.amber} style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: "14px", fontWeight: 600, color: T.textPrimary, flex: 1 }}>{label}</span>
                        {badge && <span style={{ fontSize: "11px", fontWeight: 700, color: "#fff", background: T.navy, padding: "4px 8px", borderRadius: "4px", fontFamily: "'JetBrains Mono', monospace" }}>{badge}</span>}
                        <ChevronRight size={15} color={T.textMuted} />
                      </div>
                    </Link>
                  ))}
                </div>

              </div>
            </div>

          </div>
        </main>
      </div>
    </>
  );
}

export const getServerSideProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'fr',
      getPageNamespaces('dashboard')
    )),
  },
});

export default withAuth(Dashboard);