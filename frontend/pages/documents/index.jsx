// =============================================================================
// pages/documents.jsx — Liste des documents TenderAI
// =============================================================================
//
// Design : Corporate light — navy #0F1B35 · or #C4962A · fond #F7F6F3
//
// API utilisée :
//   GET  /api/v1/me/documents?search=&status=&page=&limit=&ordering=
//   DELETE /api/v1/me/documents/{id}   (soft delete — is_deleted = true)
//
// ISOLATION RLS :
//   Le backend filtre automatiquement par tenant_id (extrait du JWT).
//   Même URL, même code — données strictement cloisonnées par organisation.
//
// =============================================================================

import Head from "next/head";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { getPageNamespaces } from "../../lib/i18n-namespaces";
import { withAuth } from "../../lib/withAuth";
import { getDocuments, deleteDocument } from "../../lib/api";
import Sidebar from "../../components/Sidebar";

import {
  FileText, Search, Eye, Trash2, AlertCircle,
  ChevronLeft, ChevronRight, X, RefreshCw, ShieldCheck,
} from "lucide-react";

// ─── Design tokens ────────────────────────────────────────────────────────────
const T = {
  navy:     "var(--navy)",
  navyLight: "var(--navy-light)",
  amber:    "var(--amber)",
  amberSoft: "var(--amber-soft)",
  cream:    "var(--cream)",
  creamDark: "var(--cream-dark)",
  surface:  "#FFFFFF",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border:   "var(--border)",
  success:  "var(--success)",  successBg: "var(--success-bg)",
  warning:  "var(--warning)",  warningBg: "var(--warning-bg)",
  danger:   "var(--danger)",   dangerBg:  "var(--danger-bg)",
  info:     "var(--info)",     infoBg:    "var(--info-bg)",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmtBudget(n) {
  if (!n) return null;
  if (n >= 1_000_000) return `€${(n / 1_000_000).toFixed(1)}M`;
  return `€${(n / 1_000).toFixed(0)}K`;
}

function fmtDate(s) {
  if (!s) return "—";
  return new Date(s).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function daysLeft(s) {
  if (!s) return null;
  return Math.ceil((new Date(s) - Date.now()) / 86_400_000);
}

// ─── Statuts ─────────────────────────────────────────────────────────────────
const STATUS = {
  completed:  { label: "Complété",    color: T.success, bg: T.successBg },
  indexed:    { label: "Indexé",      color: T.info,    bg: T.infoBg },
  processing: { label: "En cours",    color: T.warning,    bg: T.warningBg },
  uploaded:   { label: "Importé",     color: T.textSecondary,     bg: "rgba(107,101,96,0.08)" },
  pending:    { label: "En attente",  color: T.textSecondary,     bg: "rgba(107,101,96,0.08)" },
};

function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.pending;
  return (
    <span style={{
      padding: "4px 8px", borderRadius: "4px", whiteSpace: "nowrap",
      fontSize: "10px", fontWeight: 600, letterSpacing: "0.05em",
      textTransform: "uppercase", color: s.color, background: s.bg,
      fontFamily: "'JetBrains Mono', monospace",
    }}>
      {s.label}
    </span>
  );
}

// ─── Score donut ─────────────────────────────────────────────────────────────
function ScoreDial({ score, size = 38, color }) {
  if (score == null) return <span style={{ fontSize: "11px", color: T.textMuted }}>—</span>;
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#F0EDE9" strokeWidth="4" />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="4"
          strokeLinecap="round" strokeDasharray={`${(score/100)*c} ${c}`} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: 700, color }}>
        {score}
      </div>
    </div>
  );
}

// ─── Filtres ─────────────────────────────────────────────────────────────────
const LIMIT = 10;

// ─── Composant principal ──────────────────────────────────────────────────────
function DocumentsPage() {
  const { user, tenant } = useAuth();
  const { t } = useTranslation(['documents', 'common']);
  const router  = useRouter();
  const accent  = tenant?.color || T.amber;

  const [docs,    setDocs]    = useState([]);
  const [total,   setTotal]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [deleting,setDeleting]= useState(null);

  const [search,  setSearch]  = useState("");
  const [tab,     setTab]     = useState("all");

  // Tabs with translations
  const TABS = [
    { key: "all",        label: t("documents:tabs.all") },
    { key: "completed",  label: t("documents:tabs.completed") },
    { key: "processing", label: t("documents:tabs.processing") },
    { key: "indexed",    label: t("documents:tabs.indexed") },
    { key: "uploaded",   label: t("documents:tabs.uploaded") },
  ];

  const load = useCallback(async (p = 1) => {
    setLoading(true); setError(null);
    try {
      const params = { page: p, limit: LIMIT, ordering: "-created_at" };
      if (search.trim()) params.search = search.trim();
      if (tab !== "all")  params.status = tab;

      const data = await getDocuments(params);
      const items = Array.isArray(data) ? data : (data.items || []);
      const count = Array.isArray(data) ? data.length : (data.total ?? items.length);
      setDocs(items); setTotal(count); setPage(p);
    } catch (err) {
      setError(err?.response?.data?.detail || t("common:messages.load_error_documents"));
    } finally { setLoading(false); }
  }, [search, tab, t]);

  useEffect(() => {
    const t = setTimeout(() => load(1), search ? 380 : 0);
    return () => clearTimeout(t);
  }, [search, tab]);

  async function handleDelete(doc) {
    const reason = window.prompt(
      `${t("documents:actions.delete")} "${doc.filename}" ?\n\n` +
      `${t("common:messages.delete_confirmation")} (optional) :`
    );
    
    if (reason === null) return; // Annulé
    
    setDeleting(doc.id);
    try {
      const result = await deleteDocument(doc.id, reason || undefined);
      
      // Retirer de la liste
      setDocs(prev => prev.filter(d => d.id !== doc.id));
      setTotal(prev => prev - 1);
      
      // Message de succès
      alert(`✅ ${result.message}`);
    } catch (err) {
      setError(err?.response?.data?.detail || t("common:messages.delete_error"));
    }
    finally { setDeleting(null); }
  }

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <>
      <Head>
        <title>Documents — TenderAI</title>

      </Head>

      <style>{`
        @keyframes fadeUp { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
        @keyframes spin   { to{transform:rotate(360deg)} }
        * { box-sizing: border-box; }
        .doc-row { transition: background 0.15s; }
        .doc-row:hover { background: #F4F2EF !important; }
        .tab-btn { transition: all 0.15s; cursor: pointer; }
        .act-btn { transition: all 0.15s; }
        .act-btn:hover { opacity: 0.75; }
        input::placeholder { color: #B0AAA5; }
        input:focus { outline: none; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh", background: T.bg, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <Sidebar />

        <main style={{ flex: 1, overflowY: "auto", minWidth: 0, padding: "2.25rem 2.5rem" }}>
          <div style={{ maxWidth: "1000px" }}>

            {/* ── En-tête ── */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: "2rem", animation: "fadeIn 0.4s ease" }}>
              <div>
                <p style={{ fontSize: "11px", fontWeight: 700, color: accent, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: "4px" }}>
                  {t("my_documents")}
                </p>
                <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: "24px", fontWeight: 500, color: T.textPrimary, letterSpacing: "-0.01em", marginBottom: "4px" }}>
                  {t("my_tenders")}
                </h1>
                <p style={{ fontSize: "13px", color: T.textSecondary }}>
                  {loading ? `${t("loading_msg")}` : `${total} document${total !== 1 ? "s" : ""}`}
                  {tenant?.name && <> · <span style={{ color: accent, fontWeight: 500 }}>{tenant.name}</span></>}
                </p>
              </div>

              {/* Indicateur RLS */}
              <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "7px 12px", background: `${accent}08`, border: `1px solid ${accent}20`, borderRadius: "8px" }}>
                <ShieldCheck size={13} color={accent} />
    
              </div>
            </div>

            {/* ── Erreur ── */}
            {error && (
              <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 16px", marginBottom: "1.5rem", background: T.dangerBg, border: `1px solid rgba(181,60,46,0.2)`, borderRadius: "10px" }}>
                <AlertCircle size={15} color={T.danger} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: "13px", color: T.danger, flex: 1 }}>{error}</span>
                <button onClick={() => setError(null)} style={{ background: "none", border: "none", cursor: "pointer", color: T.danger, display: "flex" }}>
                  <X size={14} />
                </button>
              </div>
            )}

            {/* ── Barre recherche + filtres ── */}
            <div style={{ display: "flex", gap: "10px", marginBottom: "1.125rem", flexWrap: "wrap", animation: "fadeUp 0.4s ease 0.05s both" }}>

              {/* Recherche */}
              <div style={{ position: "relative", flex: 1, minWidth: "220px" }}>
                <Search size={14} color={T.textMuted} style={{ position: "absolute", left: "13px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
                <input
                  type="text"
                  placeholder="Nom de fichier, référence…"
                  value={search}
                  onChange={e => { setSearch(e.target.value); }}
                  style={{
                    width: "100%", padding: "10px 14px 10px 36px",
                    background: T.surface, border: `1px solid ${T.border}`,
                    borderRadius: "9px", color: T.textPrimary, fontSize: "13px",
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                    transition: "border-color 0.15s, box-shadow 0.15s",
                  }}
                  onFocus={e => { e.target.style.borderColor = accent; e.target.style.boxShadow = `0 0 0 3px ${accent}12`; }}
                  onBlur={e => { e.target.style.borderColor = T.border; e.target.style.boxShadow = "none"; }}
                />
                {search && (
                  <button onClick={() => setSearch("")} style={{ position: "absolute", right: "11px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: T.textMuted, display: "flex" }}>
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Actualiser */}
              <button
                onClick={() => load(page)}
                disabled={loading}
                style={{ display: "flex", alignItems: "center", gap: "6px", padding: "10px 14px", background: T.surface, border: `1px solid ${T.border}`, borderRadius: "9px", fontSize: "12px", fontWeight: 500, color: T.textSecondary, cursor: "pointer", fontFamily: "'Plus Jakarta Sans', sans-serif", transition: "all 0.15s" }}
                className="act-btn"
              >
                <RefreshCw size={13} style={loading ? { animation: "spin 0.8s linear infinite" } : {}} />
                Actualiser
              </button>
            </div>

            {/* ── Onglets statut ── */}
            <div style={{ display: "flex", gap: "6px", marginBottom: "1.375rem", flexWrap: "wrap", animation: "fadeUp 0.4s ease 0.08s both" }}>
              {TABS.map(t => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className="tab-btn"
                  style={{
                    padding: "7px 14px", borderRadius: "8px", border: "none",
                    background: tab === t.key ? T.navy : T.surface,
                    border: `1px solid ${tab === t.key ? T.navy : T.border}`,
                    color: tab === t.key ? "#fff" : T.textSecondary,
                    fontSize: "12px", fontWeight: 600,
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* ── Table ── */}
            <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "14px", overflow: "hidden", boxShadow: "0 1px 6px rgba(12,12,11,0.04)", marginBottom: "1.25rem", animation: "fadeUp 0.4s ease 0.12s both" }}>

              {/* Header */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 100px 85px 100px 45px 80px", padding: "10px 20px", borderBottom: `1px solid ${T.border}`, fontSize: "10px", fontWeight: 600, fontFamily: "'Sora', sans-serif", color: T.textMuted, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                <span>{t("name")}</span>
                <span>{t("status")}</span>
                <span>{t("budget")}</span>
                <span>{t("deadline")}</span>
                <span style={{ textAlign: "center" }}>{t("score")}</span>
                <span style={{ textAlign: "right" }}>{t("actions")}</span>
              </div>

              {/* Skeleton */}
              {loading && [...Array(5)].map((_, i) => (
                <div key={i} style={{ padding: "14px 20px", borderBottom: `1px solid ${T.border}`, display: "flex", gap: "12px", alignItems: "center" }}>
                  <div style={{ width: "34px", height: "34px", borderRadius: "8px", background: "#F0EDE9", flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ height: "12px", width: "55%", borderRadius: "4px", background: "#F0EDE9", marginBottom: "6px" }} />
                    <div style={{ height: "10px", width: "35%", borderRadius: "4px", background: "#F0EDE9" }} />
                  </div>
                </div>
              ))}

              {/* Vide */}
              {!loading && docs.length === 0 && (
                <div style={{ padding: "4rem", textAlign: "center" }}>
                  <FileText size={36} color={T.textMuted} style={{ margin: "0 auto 12px" }} />
                  <p style={{ fontSize: "14px", fontWeight: 600, color: T.textSecondary, marginBottom: "4px" }}>
                    Aucun document trouvé
                  </p>
                  <p style={{ fontSize: "12px", color: T.textMuted }}>
                    {search || tab !== "all" ? "Essayez de modifier vos filtres." : "Aucun document pour votre organisation."}
                  </p>
                </div>
              )}

              {/* Lignes */}
              {!loading && docs.map((doc, i) => {
                const score  = doc.document_metadata?.compliance_score ?? null;
                const budget = doc.document_metadata?.budget_eur ?? null;
                const ddl    = doc.document_metadata?.deadline ?? null;
                const days   = daysLeft(ddl);
                const scoreColor = score >= 80 ? T.success : score >= 60 ? T.warning : T.danger;

                return (
                  <div
                    key={doc.id}
                    className="doc-row"
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 100px 85px 100px 45px 80px",
                      padding: "13px 20px",
                      borderBottom: i < docs.length - 1 ? `1px solid ${T.border}` : "none",
                      alignItems: "center",
                      animation: `fadeUp 0.3s ease ${i * 0.03}s both`,
                    }}
                  >
                    {/* Document info */}
                    <div style={{ paddingRight: "14px", minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div style={{ width: "34px", height: "34px", flexShrink: 0, borderRadius: "8px", background: `${accent}10`, border: `1px solid ${accent}22`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <FileText size={14} color={accent} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: "13px", fontWeight: 600, color: T.textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: "2px" }}>
                            {doc.title || doc.filename}
                          </div>
                          <div style={{ fontSize: "10px", color: T.textMuted, fontFamily: "'JetBrains Mono', monospace" }}>
                            {doc.document_metadata?.ref || doc.id?.slice(0, 8)}
                            {" · "}{fmtDate(doc.created_at)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Statut */}
                    <div><StatusBadge status={doc.status} /></div>

                    {/* Budget */}
                    <div style={{ fontSize: "13px", fontWeight: 600, color: accent }}>
                      {fmtBudget(budget) || "—"}
                    </div>

                    {/* Deadline */}
                    <div>
                      <div style={{ fontSize: "11px", fontFamily: "'JetBrains Mono', monospace", color: T.textPrimary }}>{fmtDate(ddl)}</div>
                      {days !== null && (
                        <div style={{ fontSize: "10px", fontFamily: "'JetBrains Mono', monospace", color: days < 0 ? T.textMuted : days < 7 ? T.danger : days < 30 ? T.warning : T.textSecondary }}>
                          {days < 0 ? "Expiré" : `J–${days}`}
                        </div>
                      )}
                    </div>

                    {/* Score */}
                    <div style={{ display: "flex", justifyContent: "center" }}>
                      <ScoreDial score={score} size={36} color={scoreColor} />
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "4px" }}>
                      <button
                        onClick={() => router.push(`/documents/${doc.id}`)}
                        className="act-btn"
                        title="Voir le document"
                        style={{ width: "30px", height: "30px", borderRadius: "6px", border: `1px solid ${T.border}`, background: T.surface, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: T.textSecondary }}
                      >
                        <Eye size={13} />
                      </button>

                      {(user?.role?.name === "admin" || user?.role === "admin") && (
                        <button
                          onClick={() => handleDelete(doc)}
                          disabled={deleting === doc.id}
                          className="act-btn"
                          title="Supprimer"
                          style={{ width: "30px", height: "30px", borderRadius: "6px", border: `1px solid rgba(181,60,46,0.2)`, background: T.dangerBg, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: T.danger }}
                        >
                          {deleting === doc.id
                            ? <RefreshCw size={12} style={{ animation: "spin 0.6s linear infinite" }} />
                            : <Trash2 size={13} />
                          }
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── Pagination ── */}
            {totalPages > 1 && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", animation: "fadeUp 0.4s ease 0.15s both" }}>
                <span style={{ fontSize: "12px", color: T.textSecondary }}>
                  Page <strong style={{ color: T.textPrimary }}>{page}</strong> sur <strong style={{ color: T.textPrimary }}>{totalPages}</strong>
                  {" · "}{total} document{total !== 1 ? "s" : ""}
                </span>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    onClick={() => load(page - 1)}
                    disabled={page <= 1 || loading}
                    style={{ display: "flex", alignItems: "center", gap: "5px", padding: "7px 13px", borderRadius: "8px", border: `1px solid ${page <= 1 ? T.border : "rgba(19, 32, 58, 0.25)"}`, background: page <= 1 ? "transparent" : "rgba(19, 32, 58, 0.05)", color: page <= 1 ? T.textMuted : T.navy, fontSize: "12px", fontWeight: 600, cursor: page <= 1 ? "not-allowed" : "pointer", fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    <ChevronLeft size={13} /> Précédent
                  </button>
                  <button
                    onClick={() => load(page + 1)}
                    disabled={page >= totalPages || loading}
                    style={{ display: "flex", alignItems: "center", gap: "5px", padding: "7px 13px", borderRadius: "8px", border: `1px solid ${page >= totalPages ? T.border : "rgba(19, 32, 58, 0.25)"}`, background: page >= totalPages ? "transparent" : "rgba(19, 32, 58, 0.05)", color: page >= totalPages ? T.textMuted : T.navy, fontSize: "12px", fontWeight: 600, cursor: page >= totalPages ? "not-allowed" : "pointer", fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    Suivant <ChevronRight size={13} />
                  </button>
                </div>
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
      getPageNamespaces('documents')
    )),
  },
});

export default withAuth(DocumentsPage);
