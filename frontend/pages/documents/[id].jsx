// =============================================================================
// pages/documents/[id].jsx — Page de détail d'un document
// =============================================================================

import { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import Link from "next/link";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useAuth } from "../../context/AuthContext";
import { withAuth } from "../../lib/withAuth";
import Sidebar from "../../components/Sidebar";
import {
  ArrowLeft, FileText, Trash2, AlertCircle,
  CheckCircle, Clock, Upload, X
} from "lucide-react";
import api from "../../lib/api";

const T = {
  navy: "#0F1B35",
  gold: "#C4962A",
  bg: "#F7F6F3",
  surface: "#FFFFFF",
  ink: "#0C0C0B",
  mid: "#6B6560",
  dim: "#B0AAA5",
  border: "#E8E4DF",
  success: "#1F7A4D",
  successBg: "rgba(31,122,77,0.08)",
  danger: "#B53C2E",
  dangerBg: "rgba(181,60,46,0.08)",
};

const STATUS_CONFIG = {
  completed:  { label: "Complété",    color: T.success, bg: T.successBg },
  processing: { label: "En cours",    color: "#C4962A", bg: "rgba(196,150,42,0.08)" },
  uploaded:   { label: "Uploadé",     color: "#4A7FBF", bg: "rgba(74,127,191,0.08)" },
  indexed:    { label: "Indexé",      color: "#7A4ABF", bg: "rgba(122,74,191,0.08)" },
  error:      { label: "Erreur",      color: T.danger,  bg: T.dangerBg },
};

function DocumentDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const { tenant } = useAuth();
  const { t } = useTranslation(["documents", "common"]);
  const accent = tenant?.color || T.gold;

  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal de suppression
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // ── Charger le document ──────────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    
    async function fetchDocument() {
      try {
        setLoading(true);
        const { data } = await api.get(`/api/v1/me/documents/${id}`);
        setDocument(data);
      } catch (err) {
        setError(err?.response?.data?.detail || "Document introuvable");
      } finally {
        setLoading(false);
      }
    }
    
    fetchDocument();
  }, [id]);

  // ── Suppression ──────────────────────────────────────────────────────────
  async function handleDelete() {
    if (!id) return;
    setDeleting(true);
    setDeleteError(null);
    
    try {
      await api.delete(`/api/v1/me/documents/${id}`, {
        data: { reason: deleteReason || "Suppression par l'utilisateur" }
      });
      
      // Rediriger vers la liste
      router.push("/documents");
    } catch (err) {
      setDeleteError(err?.response?.data?.detail || "Impossible de supprimer le document");
      setDeleting(false);
    }
  }

  // ── Formatage ────────────────────────────────────────────────────────────
  function formatFileSize(bytes) {
    if (!bytes) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("fr-FR", {
      day: "2-digit", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit"
    });
  }

  // ── Rendu ────────────────────────────────────────────────────────────────
  return (
    <>
      <Head>
        <title>
          {document ? `${document.filename} — TenderAI` : "Document — TenderAI"}
        </title>

      </Head>

      <div style={{ display: "flex", minHeight: "100vh", background: T.bg, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <Sidebar />

        <main style={{ flex: 1, overflowY: "auto", padding: "2.25rem 2.5rem" }}>
          <div style={{ maxWidth: "800px", margin: "0 auto" }}>

            {/* Retour */}
            <Link href="/documents" style={{
              display: "inline-flex", alignItems: "center", gap: "6px",
              fontSize: "13px", color: T.mid, textDecoration: "none", marginBottom: "1.5rem"
            }}>
              <ArrowLeft size={14} /> Retour aux documents
            </Link>

            {/* Chargement */}
            {loading && (
              <div style={{ textAlign: "center", padding: "4rem 0", color: T.mid }}>
                <FileText size={40} style={{ marginBottom: "1rem", opacity: 0.3 }} />
                <p>Chargement...</p>
              </div>
            )}

            {/* Erreur */}
            {!loading && error && (
              <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "1.5rem", background: T.dangerBg, border: `1px solid rgba(181,60,46,0.2)`, borderRadius: "12px" }}>
                <AlertCircle size={20} color={T.danger} />
                <div>
                  <p style={{ fontWeight: 600, color: T.danger, marginBottom: "4px" }}>Document introuvable</p>
                  <p style={{ fontSize: "13px", color: T.mid }}>{error}</p>
                </div>
              </div>
            )}

            {/* Contenu */}
            {!loading && document && (
              <>
                {/* Header */}
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "2rem", gap: "1rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "16px", flex: 1 }}>
                    <div style={{ width: "56px", height: "56px", borderRadius: "14px", background: `${accent}15`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <FileText size={24} color={accent} />
                    </div>
                    <div>
                      <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "1.5rem", fontWeight: 500, color: T.ink, marginBottom: "6px" }}>
                        {document.filename}
                      </h1>
                      <StatusBadge status={document.status} />
                    </div>
                  </div>

                  {/* Bouton Supprimer */}
                  <button
                    onClick={() => setShowDeleteModal(true)}
                    style={{
                      display: "flex", alignItems: "center", gap: "8px",
                      padding: "10px 18px", background: T.dangerBg,
                      color: T.danger, border: `1px solid rgba(181,60,46,0.25)`,
                      borderRadius: "10px", fontSize: "14px", fontWeight: 600,
                      cursor: "pointer", fontFamily: "'Plus Jakarta Sans', sans-serif",
                      flexShrink: 0,
                    }}
                  >
                    <Trash2 size={16} />
                    Supprimer
                  </button>
                </div>

                {/* Informations */}
                <InfoCard title="Informations du fichier" accent={accent}>
                  <InfoRow label="Nom du fichier" value={document.filename} />
                  <InfoRow label="Taille" value={formatFileSize(document.file_size)} />
                  <InfoRow label="Type" value={document.mime_type || "PDF"} />
                  <InfoRow label="Langue" value={document.language?.toUpperCase() || "FR"} />
                  <InfoRow label="Statut" value={<StatusBadge status={document.status} />} />
                  <InfoRow label="Uploadé le" value={formatDate(document.created_at)} />
                  <InfoRow label="Modifié le" value={formatDate(document.updated_at)} />
                </InfoCard>

                {/* Métadonnées */}
                {document.document_metadata && Object.keys(document.document_metadata).length > 0 && (
                  <InfoCard title="Métadonnées de l'appel d'offres" accent={accent} style={{ marginTop: "1.5rem" }}>
                    {document.document_metadata.ref && (
                      <InfoRow label="Référence" value={document.document_metadata.ref} />
                    )}
                    {document.document_metadata.deadline && (
                      <InfoRow
                        label="Date limite"
                        value={new Date(document.document_metadata.deadline).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}
                      />
                    )}
                    {document.document_metadata.budget_eur && (
                      <InfoRow
                        label="Budget"
                        value={`€${Number(document.document_metadata.budget_eur).toLocaleString("fr-FR")}`}
                      />
                    )}
                    {document.document_metadata.compliance_score && (
                      <InfoRow
                        label="Score conformité"
                        value={`${document.document_metadata.compliance_score}%`}
                      />
                    )}
                  </InfoCard>
                )}
              </>
            )}

          </div>
        </main>
      </div>

      {/* Modal de suppression */}
      {showDeleteModal && (
        <DeleteModal
          document={document}
          deleteReason={deleteReason}
          setDeleteReason={setDeleteReason}
          deleteError={deleteError}
          deleting={deleting}
          onConfirm={handleDelete}
          onCancel={() => {
            setShowDeleteModal(false);
            setDeleteReason("");
            setDeleteError(null);
          }}
          T={T}
          accent={accent}
        />
      )}
    </>
  );
}

// =============================================================================
// Composants UI
// =============================================================================

function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || { label: status, color: T.mid, bg: "#F0EFED" };
  return (
    <span style={{
      display: "inline-block",
      padding: "3px 10px",
      background: config.bg,
      color: config.color,
      borderRadius: "20px",
      fontSize: "12px",
      fontWeight: 600,
      textTransform: "uppercase",
      letterSpacing: "0.5px",
    }}>
      {config.label}
    </span>
  );
}

function InfoCard({ title, children, accent, style = {} }) {
  return (
    <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "14px", overflow: "hidden", ...style }}>
      <div style={{ padding: "1rem 1.5rem", borderBottom: `1px solid ${T.border}`, background: "#FAFAF8" }}>
        <h3 style={{ fontSize: "13px", fontWeight: 700, color: T.mid, textTransform: "uppercase", letterSpacing: "0.5px" }}>
          {title}
        </h3>
      </div>
      <div style={{ padding: "0.5rem 0" }}>
        {children}
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", padding: "0.75rem 1.5rem", borderBottom: `1px solid ${T.border}` }}>
      <span style={{ fontSize: "13px", color: T.mid, width: "160px", flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: "14px", color: T.ink, fontWeight: 500 }}>{value || "—"}</span>
    </div>
  );
}

function DeleteModal({ document, deleteReason, setDeleteReason, deleteError, deleting, onConfirm, onCancel, T, accent }) {
  return (
    <div style={{
      position: "fixed", inset: 0,
      background: "rgba(0,0,0,0.5)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 1000, padding: "1rem",
    }}>
      <div style={{ background: T.surface, borderRadius: "16px", padding: "2rem", width: "100%", maxWidth: "480px", boxShadow: "0 20px 60px rgba(0,0,0,0.3)" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "10px", background: T.dangerBg, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Trash2 size={18} color={T.danger} />
            </div>
            <h3 style={{ fontSize: "16px", fontWeight: 700, color: T.ink }}>Supprimer le document</h3>
          </div>
          <button onClick={onCancel} style={{ background: "none", border: "none", cursor: "pointer", color: T.mid }}>
            <X size={20} />
          </button>
        </div>

        {/* Nom du fichier */}
        <div style={{ padding: "12px 16px", background: T.dangerBg, borderRadius: "8px", marginBottom: "1.25rem" }}>
          <p style={{ fontSize: "14px", color: T.danger, fontWeight: 600 }}>
            ⚠️ {document?.filename}
          </p>
          <p style={{ fontSize: "12px", color: T.mid, marginTop: "4px" }}>
            Cette action est réversible par un administrateur.
          </p>
        </div>

        {/* Raison */}
        <div style={{ marginBottom: "1.5rem" }}>
          <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: T.mid, marginBottom: "8px", textTransform: "uppercase" }}>
            Raison de la suppression (optionnel)
          </label>
          <textarea
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="Ex: Document obsolète, doublon, erreur d'upload..."
            rows={3}
            style={{
              width: "100%", padding: "10px 14px",
              background: "#F9F8F6", border: `1px solid ${T.border}`,
              borderRadius: "8px", fontSize: "14px",
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              resize: "vertical", outline: "none",
            }}
          />
        </div>

        {/* Erreur */}
        {deleteError && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "12px", background: T.dangerBg, borderRadius: "8px", marginBottom: "1rem" }}>
            <AlertCircle size={16} color={T.danger} />
            <span style={{ fontSize: "13px", color: T.danger }}>{deleteError}</span>
          </div>
        )}

        {/* Boutons */}
        <div style={{ display: "flex", gap: "12px" }}>
          <button
            onClick={onCancel}
            disabled={deleting}
            style={{
              flex: 1, padding: "12px", background: T.surface,
              color: T.mid, border: `1px solid ${T.border}`,
              borderRadius: "10px", fontSize: "14px", fontWeight: 600,
              cursor: "pointer", fontFamily: "'Plus Jakarta Sans', sans-serif",
            }}
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            style={{
              flex: 1, padding: "12px",
              background: deleting ? "#E8E5E0" : T.danger,
              color: "#fff", border: "none",
              borderRadius: "10px", fontSize: "14px", fontWeight: 600,
              cursor: deleting ? "not-allowed" : "pointer",
              fontFamily: "'Plus Jakarta Sans', sans-serif",
            }}
          >
            {deleting ? "Suppression..." : "Confirmer la suppression"}
          </button>
        </div>

      </div>
    </div>
  );
}

export default withAuth(DocumentDetailPage);

export const getServerSideProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "fr", ["documents", "common"])),
  },
});
