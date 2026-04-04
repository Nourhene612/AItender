// =============================================================================
// pages/upload.jsx — Upload de documents
// =============================================================================

import { useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { getPageNamespaces } from "../lib/i18n-namespaces";
import { useAuth } from "../context/AuthContext";
import { withAuth } from "../lib/withAuth";
import Sidebar from "../components/Sidebar";
import { Upload, FileText, AlertCircle, CheckCircle, X, ArrowLeft } from "lucide-react";
import Link from "next/link";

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

function UploadPage() {
  const { user, tenant } = useAuth();
  const router = useRouter();
  const { t } = useTranslation(['upload', 'common']);
  const accent = tenant?.color || T.gold;

  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  // Métadonnées optionnelles
  const [title, setTitle] = useState("");
  const [reference, setReference] = useState("");
  const [deadline, setDeadline] = useState("");
  const [budget, setBudget] = useState("");

  function handleDrag(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }

  function handleChange(e) {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  }

  function handleFile(selectedFile) {
    // Validation
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ];
    
    if (!allowedTypes.includes(selectedFile.type)) {
      setError(t("upload:upload_error_type"));
      return;
    }

    if (selectedFile.size > 50 * 1024 * 1024) {
      setError(t("upload:upload_error_size"));
      return;
    }

    setFile(selectedFile);
    setError(null);
    
    // Auto-remplir le titre si vide
    if (!title) {
      setTitle(selectedFile.name.replace(".pdf", ""));
    }
  }

  async function handleUpload() {
    if (!file) return;

    setUploading(true);
    setError(null);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append("file", file);
      
      // Ajouter les métadonnées si présentes
      if (title) formData.append("title", title);
      if (reference) formData.append("reference", reference);
      if (deadline) formData.append("deadline", deadline);
      if (budget) formData.append("budget_eur", budget);

      const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

      const xhr = new XMLHttpRequest();
      
      // ✅ Enable sending httpOnly cookies with cross-origin requests
      xhr.withCredentials = true;

      // Progress
      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          const percentComplete = Math.round((e.loaded / e.total) * 100);
          setProgress(percentComplete);
        }
      });

      // Completion
      xhr.addEventListener("load", () => {
        if (xhr.status === 201) {
          setSuccess(true);
          const response = JSON.parse(xhr.responseText);
          
          // Rediriger vers les documents après 1.5s
          setTimeout(() => {
            router.push("/documents");
          }, 1500);
        } else {
          const error = JSON.parse(xhr.responseText);
          setError(error.detail || t("upload:upload_error_general"));
          setUploading(false);
        }
      });

      xhr.addEventListener("error", () => {
        setError(t("upload:upload_error_general"));
        setUploading(false);
      });

      xhr.open("POST", `${API_URL}/api/v1/me/documents/upload`);
      // ✅ No need to add Authorization header — cookie sent automatically via withCredentials
      xhr.send(formData);

    } catch (err) {
      setError(err.message || t("upload:upload_error_general"));
      setUploading(false);
    }
  }

  return (
    <>
      <Head>
        <title>Importer un document — TenderAI</title>

      </Head>

      <style>{`
        * { box-sizing: border-box; }
        .upload-zone { transition: all 0.2s; }
        .upload-zone:hover { background: #F4F2EF; }
        .upload-zone.active { background: ${accent}10; border-color: ${accent}; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh", background: T.bg, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <Sidebar />

        <main style={{ flex: 1, overflowY: "auto", padding: "2.25rem 2.5rem" }}>
          <div style={{ maxWidth: "720px", margin: "0 auto" }}>

            {/* Header */}
            <div style={{ marginBottom: "2.5rem" }}>
              <Link href="/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "14px", color: T.mid, textDecoration: "none", marginBottom: "1.2rem", fontWeight: 500 }}>
                <ArrowLeft size={16} /> {t("common:buttons.back")}
              </Link>
              
              <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "2.25rem", fontWeight: 600, color: T.ink, marginBottom: "8px" }}>
                {t("upload:title")}
              </h1>
              <p style={{ fontSize: "16px", color: T.mid, fontWeight: 500 }}>
                {t("upload:subtitle")}
              </p>
            </div>

            {/* Success */}
            {success && (
              <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "18px 22px", background: T.successBg, border: `1px solid ${T.success}30`, borderRadius: "12px", marginBottom: "2rem", boxShadow: "0 2px 8px rgba(31,122,77,0.1)" }}>
                <CheckCircle size={22} color={T.success} />
                <span style={{ fontSize: "15px", color: T.success, fontWeight: 600 }}>
                  {t("upload:upload_success")}
                </span>
              </div>
            )}

            {/* Error */}
            {error && (
              <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "18px 22px", background: T.dangerBg, border: `1px solid rgba(181,60,46,0.2)`, borderRadius: "12px", marginBottom: "2rem", boxShadow: "0 2px 8px rgba(181,60,46,0.1)" }}>
                <AlertCircle size={20} color={T.danger} />
                <span style={{ fontSize: "15px", color: T.danger, flex: 1, fontWeight: 500 }}>{error}</span>
                <button onClick={() => setError(null)} style={{ background: "none", border: "none", cursor: "pointer", color: T.danger }}>
                  <X size={18} />
                </button>
              </div>
            )}

            {/* Upload Zone */}
            <div
              className={`upload-zone ${dragActive ? "active" : ""}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              style={{
                background: T.surface,
                border: `2px dashed ${dragActive ? accent : T.border}`,
                borderRadius: "16px",
                padding: "3.5rem 2.5rem",
                textAlign: "center",
                marginBottom: "2.5rem",
                cursor: "pointer",
                boxShadow: dragActive ? `0 4px 12px ${accent}20` : "0 2px 8px rgba(12,12,11,0.04)",
                transition: "all 0.2s",
              }}
            >
              {!file ? (
                <>
                  <div style={{ width: "72px", height: "72px", margin: "0 auto 1.5rem", borderRadius: "16px", background: `${accent}12`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Upload size={32} color={accent} />
                  </div>
                  
                  <p style={{ fontSize: "18px", fontWeight: 700, color: T.ink, marginBottom: "10px" }}>
                    {t("upload:drop_zone")}
                  </p>
                  <p style={{ fontSize: "15px", color: T.mid, marginBottom: "1.75rem", fontWeight: 500 }}>
                    {t("upload:or_click")}
                  </p>

                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleChange}
                    style={{ display: "none" }}
                    id="file-input"
                  />
                  <label htmlFor="file-input" style={{ display: "inline-flex", alignItems: "center", padding: "14px 28px", background: accent, color: "#fff", borderRadius: "8px", fontSize: "16px", fontWeight: 700, cursor: "pointer", boxShadow: "0 2px 8px rgba(196,134,42,0.2)", transition: "all 0.2s", height: "52px" }}>
                    {t("upload:buttons.upload")}
                  </label>
                </>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: "16px", justifyContent: "center" }}>
                  <div style={{ width: "56px", height: "56px", borderRadius: "10px", background: `${accent}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <FileText size={28} color={accent} />
                  </div>
                  <div style={{ textAlign: "left" }}>
                    <p style={{ fontSize: "16px", fontWeight: 700, color: T.ink }}>{file.name}</p>
                    <p style={{ fontSize: "14px", color: T.mid, fontWeight: 500 }}>{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  {!uploading && (
                    <button onClick={() => setFile(null)} style={{ background: "none", border: "none", cursor: "pointer", color: T.mid }}>
                      <X size={20} />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Metadata Form */}
            {file && !success && (
              <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: "14px", padding: "2rem", marginBottom: "2.5rem", boxShadow: "0 2px 8px rgba(12,12,11,0.04)" }}>
                <h3 style={{ fontSize: "17px", fontWeight: 700, color: T.ink, marginBottom: "1.5rem" }}>
                  {t("upload:subtitle")}
                </h3>

                <div style={{ display: "grid", gap: "1.5rem" }}>
                  {/* Title */}
                  <div>
                    <label style={{ display: "block", fontSize: "14px", fontWeight: 700, color: T.mid, marginBottom: "8px" }}>{t("upload:fields.title")}</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex: Appel d'offres infrastructure 2026"
                      style={{ width: "100%", padding: "12px 16px", background: "#F9F8F6", border: `1px solid ${T.border}`, borderRadius: "8px", fontSize: "15px", fontFamily: "'Plus Jakarta Sans', sans-serif", height: "48px" }}
                    />
                  </div>

                  {/* Reference */}
                  <div>
                    <label style={{ display: "block", fontSize: "14px", fontWeight: 700, color: T.mid, marginBottom: "8px" }}>{t("upload:fields.reference")}</label>
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="Ex: AO-2026-001"
                      style={{ width: "100%", padding: "12px 16px", background: "#F9F8F6", border: `1px solid ${T.border}`, borderRadius: "8px", fontSize: "15px", fontFamily: "'Plus Jakarta Sans', sans-serif", height: "48px" }}
                    />
                  </div>

                  {/* Row: Deadline + Budget */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.25rem" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "14px", fontWeight: 700, color: T.mid, marginBottom: "8px" }}>{t("upload:fields.deadline")}</label>
                      <input
                        type="date"
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                        style={{ width: "100%", padding: "12px 16px", background: "#F9F8F6", border: `1px solid ${T.border}`, borderRadius: "8px", fontSize: "15px", fontFamily: "'Plus Jakarta Sans', sans-serif", height: "48px" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "14px", fontWeight: 700, color: T.mid, marginBottom: "8px" }}>{t("upload:fields.budget")}</label>
                      <input
                        type="number"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder="Ex: 500000"
                        style={{ width: "100%", padding: "12px 16px", background: "#F9F8F6", border: `1px solid ${T.border}`, borderRadius: "8px", fontSize: "15px", fontFamily: "'Plus Jakarta Sans', sans-serif", height: "48px" }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Progress Bar */}
            {uploading && (
              <div style={{ marginBottom: "2.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                  <span style={{ fontSize: "15px", color: T.mid, fontWeight: 500 }}>{t("upload:uploading")}</span>
                  <span style={{ fontSize: "15px", fontWeight: 700, color: accent }}>{progress}%</span>
                </div>
                <div style={{ height: "10px", background: "#E8E5E0", borderRadius: "10px", overflow: "hidden", boxShadow: "0 2px 4px rgba(12,12,11,0.08)" }}>
                  <div style={{ height: "100%", background: accent, width: `${progress}%`, transition: "width 0.3s", boxShadow: "0 0 8px rgba(196,134,42,0.3)" }} />
                </div>
              </div>
            )}

            {/* Actions */}
            {file && !success && (
              <div style={{ display: "flex", gap: "14px" }}>
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  style={{
                    flex: 1,
                    padding: "16px 28px",
                    background: uploading ? "#E8E5E0" : accent,
                    color: "#fff",
                    border: "none",
                    borderRadius: "10px",
                    fontSize: "16px",
                    fontWeight: 700,
                    cursor: uploading ? "not-allowed" : "pointer",
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                    height: "56px",
                    boxShadow: uploading ? "none" : "0 2px 8px rgba(196,134,42,0.2)",
                    transition: "all 0.2s",
                  }}
                >
                  {uploading ? t("upload:uploading") : t("common:buttons.upload")}
                </button>

                {!uploading && (
                  <button
                    onClick={() => router.push("/dashboard")}
                    style={{
                      padding: "16px 28px",
                      background: T.surface,
                      color: T.mid,
                      border: `1px solid ${T.border}`,
                      borderRadius: "10px",
                      fontSize: "16px",
                      fontWeight: 600,
                      cursor: "pointer",
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      height: "56px",
                      transition: "all 0.2s",
                      boxShadow: "0 2px 4px rgba(12,12,11,0.04)",
                    }}
                  >
                    {t("common:buttons.cancel")}
                  </button>
                )}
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
      getPageNamespaces('upload')
    )),
  },
});

export default withAuth(UploadPage);