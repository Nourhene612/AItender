import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { useTranslation } from 'next-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import OTPInput from '../components/OTPInput';
import { AlertCircle, Lock, Key, Database, Shield, CheckCircle2 } from 'lucide-react';

// ─── Design tokens ────────────────────────────────────────────────────────────
const T = {
  navy:       "#0F1B35",
  navy2:      "#182B4E",
  gold:       "#C4962A",
  surface:    "#FFFFFF",
  bg:         "#F7F6F3",
  ink:        "#111110",
  muted:      "#6F6F6C",
  border:     "#E5E5E3",
  danger:     "#B53C2E",
  dangerBg:   "rgba(181,60,46,0.08)",
  info:       "#1E5FA8",
  infoBg:     "rgba(30,95,168,0.08)",
};

export default function TwoFALogin() {
  const { t } = useTranslation(['auth', 'errors', 'common']);
  const router = useRouter();
  const { finalizeLogin } = useAuth();
  const [code, setCode] = useState('');
  const [backupMode, setBackupMode] = useState(false);
  const [backupCode, setBackupCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [partialToken, setPartialToken] = useState(null);

  useEffect(() => {
    // Only run once when router is ready
    if (!router.isReady) return;

    const token = sessionStorage.getItem('partial_token') || router.query.partial_token;
    if (!token) {
      router.push('/login');
      return;
    }
    setPartialToken(token);
  }, [router.isReady, router.query.partial_token]);

  const handleVerify = async () => {
    if (!partialToken) return;

    setLoading(true);
    setError(null);

    try {
      const response = await api.post('/api/v1/auth/2fa/login', {
        partial_token: partialToken,
        code: backupMode ? undefined : code,
        backup_code: backupMode ? backupCode : undefined,
      });

      // ✅ No saveTokens() needed — backend sets access_token in httpOnly cookie
      sessionStorage.removeItem('partial_token');

      // Get redirect target (or /dashboard by default)
      const redirect = router.query.redirect
        ? decodeURIComponent(router.query.redirect)
        : null;

      // Load profile and update AuthContext before redirecting
      // This ensures withAuth finds user defined when target page loads
      await finalizeLogin(redirect);
    } catch (err) {
      const msg = err.response?.data?.detail || t('errors:auth.invalid_credentials');
      setError(msg);
      setLoading(false);
    }
  };

  if (!partialToken) {
    return null;
  }

  return (
    <>
      <Head>
        <title>{t('auth:2fa.title')} — TenderAI</title>
        <meta name="description" content={t('auth:2fa.description')} />
      </Head>

      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body { height: 100%; }
        @keyframes fadeInLeft { from { opacity: 0; transform: translateX(-20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes fadeInRight { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", minHeight: "100vh", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

        {/* LEFT PANEL — Navy branding */}
        <div style={{
          background: T.navy, color: "#fff", display: "flex", flexDirection: "column",
          justifyContent: "space-between", padding: "48px 40px", position: "relative", overflow: "hidden",
        }}>
          {/* Background grid & gradient overlays */}
          <div style={{
            position: "absolute", inset: 0, pointerEvents: "none",
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)
            `,
            backgroundSize: "60px 60px",
          }} />
          <div style={{
            position: "absolute", top: "-120px", left: "-120px", width: "400px", height: "400px",
            borderRadius: "50%", background: `radial-gradient(circle, rgba(196,150,42,0.15) 0%, transparent 70%)`,
            pointerEvents: "none", zIndex: 0,
          }} />

          <div style={{ position: "relative", zIndex: 1 }}>
            {/* Logo */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "56px" }}>
              <div style={{ fontSize: "20px", fontWeight: 600, letterSpacing: "0.02em" }}>
                Tender<span style={{ color: T.gold }}>AI</span>
              </div>
            </div>

            {/* Headline */}
            <h1 style={{
              fontSize: "40px", lineHeight: 1.2, fontWeight: 500, marginBottom: "18px",
              letterSpacing: "-0.01em",
            }}>
              {t('auth:2fa.heading')}
            </h1>

            {/* Subheading */}
            <p style={{
              fontSize: "16px", lineHeight: 1.7, color: "rgba(255,255,255,0.65)",
              marginBottom: "48px", maxWidth: "340px",
            }}>
              {t('auth:2fa.description')}
            </p>

            {/* Features */}
            <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "56px" }}>
              {[
                { Icon: Lock, label: "OTP Verification — Secure temporary code" },
                { Icon: Key, label: "Backup Codes — Access if lost" },
                { Icon: Shield, label: "Fernet Encryption — Protected secrets" },
              ].map(({ Icon, label }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "15px" }}>
                  <div style={{
                    width: "40px", height: "40px", borderRadius: "6px",
                    background: "rgba(196,150,42,0.15)", border: "1px solid rgba(196,150,42,0.25)",
                    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                  }}>
                    <Icon size={16} color={T.gold} />
                  </div>
                  <span style={{ color: "rgba(255,255,255,0.78)" }}>{label}</span>
                </div>
              ))}
            </div>

            {/* Compliance Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1px", background: "rgba(255,255,255,0.08)", borderRadius: "10px", overflow: "hidden", marginTop: "40px" }}>
              {[
                { value: "TOTP", label: "Auth" },
                { value: "12 codes", label: "Backup" },
                { value: "AES-256", label: "Encryption" },
              ].map(({ value, label }) => (
                <div key={label} style={{
                  background: "rgba(255,255,255,0.025)", padding: "20px 16px",
                  borderRight: label !== "Encryption" ? `1px solid rgba(255,255,255,0.08)` : "none",
                }}>
                  <div style={{ fontSize: "20px", fontWeight: 700, color: T.gold, letterSpacing: "-0.01em", marginBottom: "4px" }}>
                    {value}
                  </div>
                  <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.35)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    {label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <p style={{
            fontSize: "11px", color: "rgba(255,255,255,0.2)", letterSpacing: "0.05em",
            position: "relative", zIndex: 1,
          }}>
            © 2026 TenderAI — Restricted to authorized users
          </p>
        </div>

        {/* RIGHT PANEL — Form */}
        <div style={{
          background: T.bg, display: "flex", alignItems: "center", justifyContent: "center",
          padding: "48px 40px",
        }}>
          <div style={{ width: "100%", maxWidth: "380px" }}>

            {/* Form header */}
            <div style={{ marginBottom: "40px" }}>
              <p style={{
                fontSize: "12px", fontWeight: 700, color: T.gold,
                letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "8px",
              }}>
                {backupMode ? t('auth:2fa.backup_code_label') : "Sécurité"}
              </p>
              <h2 style={{
                fontSize: "32px", fontWeight: 600, color: T.ink,
                marginBottom: "14px", letterSpacing: "-0.01em",
              }}>
                {t('auth:2fa.title')}
              </h2>
              <p style={{
                fontSize: "15px", color: T.muted, lineHeight: 1.7,
              }}>
                {backupMode
                  ? t('auth:2fa.backup_subtitle')
                  : t('auth:2fa.code_subtitle')}
              </p>
            </div>

            {/* Error message */}
            {error && (
              <div style={{
                display: "flex", gap: "12px", padding: "14px 16px",
                background: T.dangerBg, border: `1px solid rgba(181,60,46,0.3)`,
                borderRadius: "8px", marginBottom: "28px", boxShadow: "0 2px 4px rgba(0,0,0,0.04)",
              }}>
                <AlertCircle size={18} color={T.danger} style={{ flexShrink: 0, marginTop: "2px" }} />
                <span style={{ fontSize: "14px", color: T.danger, fontWeight: 500 }}>{error}</span>
              </div>
            )}

            {/* Input section */}
            {!backupMode ? (
              <div style={{ marginBottom: "24px" }}>
                <OTPInput
                  value={code}
                  onChange={setCode}
                  onComplete={handleVerify}
                  disabled={loading}
                  error={!!error}
                />
              </div>
            ) : (
              <div style={{ marginBottom: "32px" }}>
                <input
                  type="text"
                  value={backupCode}
                  onChange={(e) => setBackupCode(e.target.value)}
                  placeholder={t('auth:2fa.backup_placeholder')}
                  disabled={loading}
                  style={{
                    width: "100%",
                    padding: "14px 16px",
                    fontSize: "15px",
                    border: `2px solid ${error ? T.danger : T.border}`,
                    borderRadius: "8px",
                    background: T.surface,
                    color: T.ink,
                    fontFamily: "monospace",
                    outline: "none",
                    transition: "all 0.2s",
                    height: "56px",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
                  }}
                  onFocus={(e) => {
                    if (!error) { e.currentTarget.style.borderColor = T.info; e.currentTarget.style.boxShadow = "0 2px 8px rgba(30,95,168,0.15)"; }
                  }}
                  onBlur={(e) => {
                    if (!error) { e.currentTarget.style.borderColor = T.border; e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.05)"; }
                  }}
                />
              </div>
            )}

            {/* Toggle button */}
            <div style={{ marginBottom: "32px" }}>
              <button
                type="button"
                onClick={() => {
                  setBackupMode(!backupMode);
                  setCode("");
                  setBackupCode("");
                  setError(null);
                }}
                disabled={loading}
                style={{
                  fontSize: "14px",
                  color: T.info,
                  background: "none",
                  border: "none",
                  cursor: loading ? "not-allowed" : "pointer",
                  padding: 0,
                  fontWeight: 600,
                  opacity: loading ? 0.5 : 1,
                  transition: "opacity 0.2s",
                }}
              >
                {backupMode ? t('auth:2fa.back_to_code') : t('auth:2fa.use_backup')}
              </button>
            </div>

            {/* Submit button */}
            <button
              onClick={handleVerify}
              disabled={loading || (!backupMode && code.length !== 6) || (backupMode && !backupCode.trim())}
              style={{
                width: "100%",
                padding: "14px 20px",
                height: "56px",
                background:
                  loading || (!backupMode && code.length !== 6) || (backupMode && !backupCode.trim())
                    ? T.border
                    : T.info,
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                fontSize: "15px",
                fontWeight: "600",
                cursor:
                  loading || (!backupMode && code.length !== 6) || (backupMode && !backupCode.trim())
                    ? "not-allowed"
                    : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                transition: "all 0.2s",
                opacity:
                  loading || (!backupMode && code.length !== 6) || (backupMode && !backupCode.trim())
                    ? 0.5
                    : 1,
                boxShadow: loading || (!backupMode && code.length !== 6) || (backupMode && !backupCode.trim())
                  ? "0 1px 3px rgba(0,0,0,0.05)"
                  : "0 2px 8px rgba(30,95,168,0.15)",
              }}
              onMouseEnter={(e) => {
                if (
                  !(loading || (!backupMode && code.length !== 6) || (backupMode && !backupCode.trim()))
                ) {
                  e.currentTarget.style.background = T.navy2;
                  e.currentTarget.style.boxShadow = "0 4px 12px rgba(30,95,168,0.25)";
                }
              }}
              onMouseLeave={(e) => {
                if (
                  !(loading || (!backupMode && code.length !== 6) || (backupMode && !backupCode.trim()))
                ) {
                  e.currentTarget.style.background = T.info;
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(30,95,168,0.15)";
                }
              }}
            >
              {loading ? (
                <>
                  <span style={{ animation: "spin 1s linear infinite", display: "inline-block" }}>⚙️</span>
                  {t('auth:2fa.submit_loading')}…
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  {t('auth:2fa.submit')}
                </>
              )}
            </button>

            {/* Footer link */}
            <div style={{ marginTop: "32px", paddingTop: "32px", borderTop: `1px solid ${T.border}`, textAlign: "center" }}>
              <p style={{ fontSize: "14px", color: T.muted, fontWeight: 500 }}>
                {t('auth:2fa.problem')} {" "}
                <button
                  onClick={() => {
                    sessionStorage.removeItem('partial_token');
                    router.push('/login');
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    color: T.info,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "14px",
                    transition: "opacity 0.2s",
                  }}
                  onMouseEnter={e => e.currentTarget.style.opacity = "0.7"}
                  onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                >
                  {t('auth:2fa.back_to_login')}
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export const getStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'fr', [
      'auth',
      'errors',
      'common',
    ])),
  },
});
