import { useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";

const T = {
  navy: "var(--navy)",
  amber: "var(--amber)",
  amberSubtle: "var(--amber-subtle)",
  white: "#FFFFFF",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  borderStrong: "var(--border-strong)",
  danger: "var(--danger)",
  dangerBg: "var(--danger-bg)",
};

// Inline Icons - Email, Password, Eye icons only
const IconMail = (props) => (
  <svg {...props} viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" strokeLinecap="round" />
    <path d="M22 6l-10 7L2 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconLockInput = (props) => (
  <svg {...props} viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M19 11H5c-1.66 0-3 1.34-3 3v6c0 1.66 1.34 3 3 3h14c1.66 0 3-1.34 3-3v-6c0-1.66-1.34-3-3-3zm-5 7c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3.1-9c.9-1.3 1.4-2.6 1.4-4.1 0-4.41-3.59-8-8-8S2 1.59 2 6c0 1.5.5 2.8 1.4 4.1" strokeLinecap="round" />
  </svg>
);

const IconEye = (props) => (
  <svg {...props} viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" strokeLinecap="round" />
  </svg>
);

const IconEyeOff = (props) => (
  <svg {...props} viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M11.83 9L5.5 2.73A9.041 9.041 0 0 1 12 2c5 0 9.27 3.11 11 7.5-.5 1.23-1.29 2.38-2.26 3.35M2 4.27l2.57 2.57M2 4.27l5.73 5.73M9.9 5a3 3 0 0 1 5.6 1.3M17.9 11.84c1.40-1.39 2.39-3.03 2.84-4.84-.5-1.23-1.29-2.38-2.26-3.35M21.73 21.73l-6.87-6.87M12.27 13.5l-2.57 2.57" strokeLinecap="round" />
  </svg>
);

export default function LoginPage() {
  const { t } = useTranslation(['auth', 'errors', 'common']);
  const router = useRouter();
  const { logout, finalizeLogin } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const disabled = loading || !email.trim() || !password.trim();

  async function handleSubmit(e) {
    e?.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError(t('errors:validation.all_fields_required'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await api.post("/api/v1/auth/login", {
        email: email.trim(),
        password
      });

      console.log("✅ Login response:", response.data);

      if (response.data.requires_2fa) {
        console.log("🔐 2FA required, storing partial token...");
        sessionStorage.setItem("partial_token", response.data.partial_token);

        // Preserve redirect param for after 2FA
        const redirectParam = router.query.redirect
          ? `?redirect=${encodeURIComponent(router.query.redirect)}`
          : "";

        console.log("➡️ Redirecting to /2fa-login...");
        setLoading(false);
        router.push(`/2fa-login${redirectParam}`);
        return;
      }

      console.log("✅ Tokens received. Access token in httpOnly cookie, loading profile...");
      // ✅ No need to call saveTokens() — backend set access_token httpOnly cookie

      // Get redirect target (or /dashboard by default)
      const redirect = router.query.redirect
        ? decodeURIComponent(router.query.redirect)
        : null;

      // Load profile and update AuthContext before redirecting
      // This ensures withAuth finds user defined when target page loads
      await finalizeLogin(redirect);
    } catch (err) {
      console.error("❌ Login error:", {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message
      });
      const msg = err.response?.data?.detail || err.response?.data?.message || t('errors:auth.invalid_credentials');
      setError(msg);
      setLoading(false);
    }
  }

  return (
    <>
      <Head>
        <title>{t('auth:login.title')} — TenderAI</title>
        <meta name="description" content={t('auth:login.subtitle')} />
      </Head>

      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body { height: 100%; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeInLeft { from { opacity: 0; transform: translateX(-20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes fadeInRight { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh", fontFamily: "'Plus Jakarta Sans', sans-serif", background: "#FFFFFF" }}>

        {/* ════════════════════════════════════════════
            FULL WIDTH FORM
        ════════════════════════════════════════════ */}
        <div style={{
          background: "#FFFFFF", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          padding: "0 24px", width: "100%", minHeight: "100vh",
        }}>
          <div style={{ width: "100%", maxWidth: "520px" }}>

            {/* Header avec logo */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "60px", justifyContent: "center" }}>
              <div style={{ fontFamily: "'Sora', sans-serif", fontSize: "32px", fontWeight: 600, letterSpacing: "0.02em", color: T.navy }}>
                Tender<span style={{ color: T.amber }}>AI</span>
              </div>
            </div>

            {/* Form header */}
            <div style={{ marginBottom: "48px", textAlign: "center" }}>
              <h2 style={{
                fontFamily: "'Sora', sans-serif", fontSize: "40px", fontWeight: 500, color: T.textPrimary,
                marginBottom: "14px", letterSpacing: "-0.01em",
              }}>
                {t('auth:login.title')}
              </h2>
              <p style={{
                fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: "16px", color: T.textMuted,
                lineHeight: 1.6,
              }}>
                {t('auth:login.subtitle')}
              </p>
            </div>

            <form onSubmit={handleSubmit} style={{ marginBottom: "24px" }}>

              {/* Error Message */}
              {error && (
                <div style={{
                  display: "flex", gap: "10px", padding: "14px 16px",
                  background: T.dangerBg, borderInlineStart: `3px solid ${T.danger}`,
                  borderRadius: "0 6px 6px 0", marginBottom: "24px",
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                }}>
                  <span style={{ fontSize: "14px", color: T.danger }}>{error}</span>
                </div>
              )}

              {/* Email field */}
              <div style={{ marginBottom: "20px" }}>
                <label style={{
                  display: "block", fontFamily: "'Sora', sans-serif", fontSize: "12px", fontWeight: 600,
                  color: T.textSecondary, marginBottom: "8px",
                  textTransform: "uppercase", letterSpacing: "0.05em",
                }}>
                  {t('auth:login.email_label')}
                </label>
                <div style={{ position: "relative" }}>
                  <IconMail style={{
                    position: "absolute", insetInlineStart: "14px", top: "16px",
                    pointerEvents: "none", transition: "color 0.2s",
                    color: focusedField === "email" ? T.amber : T.textMuted,
                  }} />
                  <input
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setError(null); }}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField(null)}
                    placeholder="vous@organisation.tn"
                    autoComplete="email"
                    autoFocus
                    style={{
                      width: "100%", height: "56px", padding: "0 14px 0 50px",
                      borderRadius: "8px", fontSize: "15px", fontFamily: "'Plus Jakarta Sans', sans-serif",
                      border: `1.5px solid ${focusedField === "email" ? T.amber : T.borderStrong}`,
                      background: focusedField === "email" ? T.amberSubtle : "#FFFFFF",
                      outline: "none", transition: "all 0.2s", color: T.textPrimary,
                    }}
                  />
                </div>
              </div>

              {/* Password field */}
              <div style={{ marginBottom: "20px" }}>
                <label style={{
                  display: "block", fontFamily: "'Sora', sans-serif", fontSize: "12px", fontWeight: 600,
                  color: T.textSecondary, marginBottom: "8px",
                  textTransform: "uppercase", letterSpacing: "0.05em",
                }}>
                  {t('auth:login.password_label')}
                </label>
                <div style={{ position: "relative" }}>
                  <IconLockInput style={{
                    position: "absolute", insetInlineStart: "14px", top: "16px",
                    pointerEvents: "none", transition: "color 0.2s",
                    color: focusedField === "password" ? T.amber : T.textMuted,
                  }} />
                  <input
                    type={showPwd ? "text" : "password"}
                    value={password}
                    onChange={e => { setPassword(e.target.value); setError(null); }}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField(null)}
                    placeholder={t('auth:login.password_placeholder')}
                    autoComplete="current-password"
                    style={{
                      width: "100%", height: "56px", padding: "0 50px 0 50px",
                      borderRadius: "8px", fontSize: "15px", fontFamily: "'Plus Jakarta Sans', sans-serif",
                      border: `1.5px solid ${focusedField === "password" ? T.amber : T.borderStrong}`,
                      background: focusedField === "password" ? T.amberSubtle : "#FFFFFF",
                      outline: "none", transition: "all 0.2s", color: T.textPrimary,
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    style={{
                      position: "absolute", insetInlineEnd: "14px", top: "16px",
                      background: "none", border: "none", cursor: "pointer",
                      padding: "0", display: "flex", alignItems: "center",
                      color: focusedField === "password" ? T.amber : T.textMuted,
                      transition: "color 0.2s",
                    }}
                    onMouseEnter={e => e.target.style.color = T.amber}
                    onMouseLeave={e => e.target.style.color = focusedField === "password" ? T.amber : T.textMuted}
                  >
                    {showPwd ? <IconEyeOff /> : <IconEye />}
                  </button>
                </div>
              </div>

              {/* Forgot password link */}
              <div style={{ marginBottom: "32px", textAlign: "end" }}>
                <a href="/auth/reset-password" style={{
                  fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: "14px", color: T.amber, fontWeight: 500,
                  textDecoration: "none", transition: "opacity 0.2s",
                }}
                  onMouseEnter={e => e.target.style.opacity = "0.7"}
                  onMouseLeave={e => e.target.style.opacity = "1"}
                >
                  {t('auth:login.forgot_password')}
                </a>
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={disabled}
                style={{
                  width: "100%", height: "58px",
                  background: disabled ? "var(--cream-dark)" : T.navy,
                  color: disabled ? T.textMuted : T.white,
                  border: "none", borderRadius: "8px",
                  fontFamily: "'Sora', sans-serif", fontSize: "15px", fontWeight: 600,
                  letterSpacing: "0.06em", textTransform: "uppercase",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
                  cursor: disabled ? "not-allowed" : "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={e => !disabled && (e.target.style.background = "var(--navy-light)")}
                onMouseLeave={e => !disabled && (e.target.style.background = T.navy)}
              >
                {loading ? (
                  <>
                    <div style={{
                      width: "16px", height: "16px", border: "2px solid rgba(255,255,255,0.3)",
                      borderTopColor: T.white, borderRadius: "50%", animation: "spin 0.8s linear infinite",
                    }} />
                    {t('auth:login.submit_loading')}
                  </>
                ) : (
                  <>
                    {t('auth:login.submit')} →
                  </>
                )}
              </button>

            </form>



            {/* Terms */}
            <p style={{
              fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: "13px", color: T.textMuted,
              textAlign: "center", lineHeight: 1.7,
            }}>
              {t('auth:login.terms')}{" "}
              <a href="/terms" style={{ color: T.amber, textDecoration: "none", fontWeight: 600 }}>
                {t('auth:login.terms_link')}
              </a>
            </p>
          </div>
        </div>
      </div>

      {/* Mobile responsive */}
      <style>{`
        @media (max-width: 768px) {
          div[style*="maxWidth: 520px"] {
            padding: 0 16px;
            max-width: 100% !important;
          }
        }
      `}</style>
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
