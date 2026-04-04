import { useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { useTranslation } from 'next-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { getPageNamespaces } from '../../lib/i18n-namespaces';
import api from '../../lib/api';
import { AlertCircle, Eye, EyeOff, AlertTriangle, CheckCircle } from 'lucide-react';

// Design tokens matching 2fa-setup.jsx
const T = {
  bg: '#F7F6F3',
  surface: '#FFFFFF',
  ink: '#0C0C0B',
  muted: '#6B6560',
  border: '#E8E4DF',
  gold: '#C4962A',
  danger: '#B53C2E',
  dangerBg: 'rgba(181, 60, 46, 0.08)',
  success: '#1F7A4D',
  successBg: 'rgba(31, 122, 77, 0.08)',
};

export default function TwoFADisable() {
  const router = useRouter();
  const { t } = useTranslation(['settings', 'common']);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handleDisable = async () => {
    console.log('handleDisable called, password length:', password.length);
    
    if (!password.trim()) {
      console.log('Password is empty');
      setError(t('settings:2fa_disable_password_required'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log('Sending request to /api/v1/auth/2fa/disable');
      const response = await api.post('/api/v1/auth/2fa/disable', { password });
      console.log('Response:', response);
      setSuccess(true);
      setTimeout(() => {
        router.push('/settings');
      }, 2000);
    } catch (err) {
      console.error('Error:', err);
      const msg =
        err.response?.data?.detail ||
        t('settings:2fa_disable_error');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Désactiver la 2FA — TenderAI</title>
        <meta name="description" content="Désactivation de l'authentification à deux facteurs" />
      </Head>

      <div
        style={{
          minHeight: '100vh',
          background: T.bg,
          padding: '32px 20px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          {/* Header */}
          <div style={{ marginBottom: '40px' }}>
            <Link
              href="/settings"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                color: T.muted,
                textDecoration: 'none',
                marginBottom: '20px',
                transition: 'color 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = T.gold)}
              onMouseLeave={(e) => (e.currentTarget.style.color = T.muted)}
            >
              ← Retour aux paramètres
            </Link>
            <h1 style={{ fontSize: '32px', fontWeight: '700', color: T.ink, marginBottom: '12px' }}>
              Désactiver la 2FA
            </h1>
            <p style={{ fontSize: '14px', color: T.muted, lineHeight: 1.6 }}>
              Vous devrez confirmer votre identité avec votre mot de passe
            </p>
          </div>

          {/* Warning Banner */}
          <div
            style={{
              background: T.dangerBg,
              border: `1px solid ${T.danger}33`,
              borderRadius: '8px',
              padding: '16px',
              display: 'flex',
              gap: '12px',
              marginBottom: '32px',
            }}
          >
            <AlertTriangle
              size={16}
              color={T.danger}
              style={{ flexShrink: 0, marginTop: '2px' }}
            />
            <div>
              <p
                style={{
                  fontSize: '13px',
                  fontWeight: '600',
                  color: T.danger,
                  marginBottom: '4px',
                }}
              >
                Action irréversible
              </p>
              <p style={{ fontSize: '12px', color: T.danger, lineHeight: 1.5 }}>
                Désactiver la 2FA réduira considérablement la sécurité de votre compte. Vous ne
                serez protégé que par votre mot de passe.
              </p>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div
              style={{
                display: 'flex',
                gap: '12px',
                padding: '12px 14px',
                background: T.dangerBg,
                border: `1px solid ${T.danger}33`,
                borderRadius: '8px',
                marginBottom: '24px',
              }}
            >
              <AlertCircle size={16} color={T.danger} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span style={{ fontSize: '12px', color: T.danger }}>{error}</span>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div
              style={{
                background: T.successBg,
                border: `1px solid ${T.success}33`,
                borderRadius: '8px',
                padding: '16px',
                display: 'flex',
                gap: '12px',
                marginBottom: '24px',
              }}
            >
              <CheckCircle size={16} color={T.success} style={{ flexShrink: 0, marginTop: '2px' }} />
              <p style={{ fontSize: '13px', color: T.success, fontWeight: '600' }}>
                2FA désactivée. Redirection en cours...
              </p>
            </div>
          )}

          {/* Form Card */}
          {!success && (
            <div
              style={{
                background: T.surface,
                border: `1px solid ${T.border}`,
                borderRadius: '12px',
                padding: '32px',
              }}
            >
              {/* Password Input */}
              <div style={{ marginBottom: '32px' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: T.ink,
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}
                >
                  Mot de passe
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !loading && password.trim()) {
                        handleDisable();
                      }
                    }}
                    placeholder="••••••••"
                    disabled={loading}
                    style={{
                      width: '100%',
                      padding: '12px 40px 12px 14px',
                      border: `2px solid ${error ? T.danger : T.border}`,
                      borderRadius: '8px',
                      background: T.bg,
                      color: T.ink,
                      fontSize: '14px',
                      outline: 'none',
                      transition: 'all 0.2s',
                      opacity: loading ? 0.6 : 1,
                      cursor: loading ? 'not-allowed' : 'text',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={loading}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: loading ? 'not-allowed' : 'pointer',
                      color: T.muted,
                      padding: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  onClick={() => router.push('/settings')}
                  disabled={loading}
                  style={{
                    flex: 1,
                    padding: '12px 16px',
                    background: T.border,
                    color: T.muted,
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s',
                    opacity: loading ? 0.6 : 1,
                  }}
                  onMouseEnter={(e) => {
                    if (!loading) e.target.style.background = '#D9D5CF';
                  }}
                  onMouseLeave={(e) => {
                    if (!loading) e.target.style.background = T.border;
                  }}
                >
                  Annuler
                </button>
                <button
                  onClick={handleDisable}
                  disabled={loading || !password.trim()}
                  style={{
                    flex: 1,
                    padding: '12px 16px',
                    background:
                      loading || !password.trim()
                        ? T.border
                        : T.danger,
                    color:
                      loading || !password.trim()
                        ? T.muted
                        : T.surface,
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: loading || !password.trim() ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s',
                    opacity: loading || !password.trim() ? 0.6 : 1,
                  }}
                  onMouseEnter={(e) => {
                    if (!loading && password.trim()) {
                      e.target.style.background = '#8B2E1F';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!loading && password.trim()) {
                      e.target.style.background = T.danger;
                    }
                  }}
                >
                  {loading ? 'Désactivation...' : 'Désactiver'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export const getServerSideProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'fr',
      getPageNamespaces('settings', 'auth')
    )),
  },
});

export default TwoFADisable;
