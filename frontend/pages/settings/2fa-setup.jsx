import { useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { useTranslation } from 'next-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { getPageNamespaces } from '../../lib/i18n-namespaces';
import api from '../../lib/api';
import OTPInput from '../../components/OTPInput';
import { AlertCircle, Copy, Check, Shield, Lock, AlertTriangle } from 'lucide-react';

export default function TwoFASetup() {
  const router = useRouter();
  const [step, setStep] = useState(0); // 0: Start, 1: Scanner, 2: Verify, 3: Success
  const [qrCode, setQrCode] = useState(null);
  const [secret, setSecret] = useState(null);
  const [backupCodes, setBackupCodes] = useState([]);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const { t } = useTranslation(['settings', 'common']);

  const handleStartSetup = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/api/v1/auth/2fa/setup');
      setQrCode(response.data.qr_code);
      setSecret(response.data.secret);
      setBackupCodes(response.data.backup_codes);
      setStep(1);
    } catch (err) {
      setError(t('settings:2fa_setup_error'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (code.length !== 6) return;

    setLoading(true);
    setError(null);

    try {
      await api.post('/api/v1/auth/2fa/verify', { code });
      setStep(3);  // Go to confirmation/success step first
      setTimeout(() => {
        router.push('/settings');
      }, 3000);  // Give user time to see the confirmation
    } catch (err) {
      const msg = err.response?.data?.detail || 'Code invalide.';
      setError(msg);
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text, setCopied) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyAllBackupCodes = () => {
    const text = backupCodes.join('\n');
    navigator.clipboard.writeText(text);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  return (
    <>
      <Head>
        <title>Activer la 2FA — TenderAI</title>
        <meta name="description" content="Activation de l'authentification à deux facteurs" />
      </Head>

      <div
        style={{
          minHeight: '100vh',
          background: '#F7F6F3',
          padding: '32px 20px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '600px',
            margin: '0 auto',
          }}
        >
          {/* Header */}
          <div style={{ marginBottom: '40px' }}>
            <Link
              href="/settings"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                color: '#6B6560',
                textDecoration: 'none',
                marginBottom: '20px',
                transition: 'color 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#C4962A')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#6B6560')}
            >
              ← Retour aux paramètres
            </Link>
            <h1
              style={{
                fontSize: '32px',
                fontWeight: '700',
                color: '#0C0C0B',
                marginBottom: '12px',
              }}
            >
              Activer l'authentification à deux facteurs
            </h1>
            <p style={{ fontSize: '14px', color: '#6B6560', lineHeight: 1.6 }}>
              Renforcez la sécurité de votre compte en ajoutant une couche supplémentaire de
              protection
            </p>
          </div>

          {/* Step indicator */}
          <div style={{ display: 'flex', gap: '12px', marginBottom: '40px' }}>
            {[
              { num: 1, label: 'Scanner' },
              { num: 2, label: 'Vérifier' },
              { num: 3, label: 'Confirmé' },
            ].map((s) => (
              <div
                key={s.num}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background:
                      step >= s.num
                        ? '#C4962A'
                        : step > s.num
                        ? '#1F7A4D'
                        : '#E8E4DF',
                    color: '#0C0C0B',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '14px',
                    fontWeight: '600',
                  }}
                >
                  {step > s.num ? '✓' : s.num}
                </div>
                <span style={{ fontSize: '12px', color: '#6B6560' }}>{s.label}</span>
              </div>
            ))}
          </div>

          {/* Error message */}
          {error && (
            <div
              style={{
                display: 'flex',
                gap: '12px',
                padding: '12px 14px',
                background: 'rgba(181, 60, 46, 0.08)',
                border: '1px solid rgba(181, 60, 46, 0.3)',
                borderRadius: '8px',
                marginBottom: '24px',
              }}
            >
              <AlertCircle size={16} color="#B53C2E" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span style={{ fontSize: '12px', color: '#B53C2E' }}>{error}</span>
            </div>
          )}

          {/* Step 0: Start */}
          {step === 0 && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #E8E4DF',
                borderRadius: '12px',
                padding: '32px',
                textAlign: 'center',
              }}
            >
              <div style={{ marginBottom: '32px' }}>
                <Shield size={48} color="#C4962A" style={{ margin: '0 auto 16px' }} />
              </div>
              <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#0C0C0B', marginBottom: '12px' }}>
                Configurer l'authentification à deux facteurs
              </h2>
              <p style={{ fontSize: '14px', color: '#6B6560', marginBottom: '24px', lineHeight: 1.6 }}>
                Vous allez configurer une couche supplémentaire de sécurité pour votre compte.
                Vous aurez besoin d'une application d'authentification comme Google Authenticator, Authy ou Microsoft Authenticator.
              </p>
              <button
                onClick={handleStartSetup}
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  background: loading ? '#E8E4DF' : '#C4962A',
                  color: loading ? '#B0AAA5' : '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  if (!loading) e.target.style.background = '#B07D1A';
                }}
                onMouseLeave={(e) => {
                  if (!loading) e.target.style.background = '#C4962A';
                }}
              >
                {loading ? 'Initialisation...' : 'Commencer la configuration →'}
              </button>
            </div>
          )}

          {/* Step 1: QR Code & Secret */}
          {step === 1 && qrCode && secret && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #E8E4DF',
                borderRadius: '12px',
                padding: '32px',
              }}
            >
              <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#0C0C0B', marginBottom: '20px' }}>
                Étape 1 : Scanner le code QR
              </h2>

              {/* QR Code */}
              <div style={{ marginBottom: '32px', textAlign: 'center' }}>
                <img
                  src={qrCode}
                  alt="QR Code"
                  style={{
                    width: '200px',
                    height: '200px',
                    border: '8px solid #E8E4DF',
                    borderRadius: '12px',
                  }}
                />
              </div>

              <p style={{ fontSize: '12px', color: '#6B6560', marginBottom: '20px', textAlign: 'center' }}>
                Scannez ce code QR avec votre application d'authentification (Google Authenticator,
                Authy, Microsoft Authenticator, etc.)
              </p>

              {/* Manual secret */}
              <div
                style={{
                  background: '#F9F9F8',
                  border: '1px solid #E8E4DF',
                  borderRadius: '8px',
                  padding: '16px',
                  marginBottom: '24px',
                }}
              >
                <p style={{ fontSize: '11px', color: '#B0AAA5', marginBottom: '8px', textTransform: 'uppercase' }}>
                  Clé manuelle
                </p>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <code
                    style={{
                      flex: 1,
                      fontSize: '14px',
                      fontFamily: 'monospace',
                      color: '#0C0C0B',
                      letterSpacing: '0.1em',
                      wordBreak: 'break-all',
                    }}
                  >
                    {secret}
                  </code>
                  <button
                    onClick={() => copyToClipboard(secret, setCopiedSecret)}
                    style={{
                      padding: '8px',
                      background: '#E8E4DF',
                      border: 'none',
                      borderRadius: '6px',
                      color: '#6B6560',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s',
                      flexShrink: 0,
                    }}
                    onMouseEnter={(e) => (e.target.style.background = '#C4962A')}
                    onMouseLeave={(e) => (e.target.style.background = '#E8E4DF')}
                  >
                    {copiedSecret ? <Check size={16} color="#1F7A4D" /> : <Copy size={16} />}
                  </button>
                </div>
              </div>

              {/* Backup codes preview */}
              <div
                style={{
                  background: '#F9F9F8',
                  border: '1px solid #E8E4DF',
                  borderRadius: '8px',
                  padding: '16px',
                  marginBottom: '24px',
                }}
              >
                <p style={{ fontSize: '11px', color: '#B0AAA5', marginBottom: '12px', textTransform: 'uppercase' }}>
                  Codes de secours (extraits)
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '12px' }}>
                  {backupCodes.slice(0, 4).map((code, i) => (
                    <code
                      key={i}
                      style={{
                        fontSize: '12px',
                        fontFamily: 'monospace',
                        color: '#6B6560',
                        background: '#FFFFFF',
                        padding: '8px',
                        borderRadius: '4px',
                        textAlign: 'center',
                      }}
                    >
                      {code}
                    </code>
                  ))}
                </div>
                <p style={{ fontSize: '11px', color: '#6B6560' }}>
                  …et {backupCodes.length - 4} autres codes
                </p>
              </div>

              <button
                onClick={() => setStep(2)}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  background: '#C4962A',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => (e.target.style.background = '#B07D1A')}
                onMouseLeave={(e) => (e.target.style.background = '#C4962A')}
              >
                Continuer →
              </button>
            </div>
          )}

          {/* Step 2: Verify Code */}
          {step === 2 && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #E8E4DF',
                borderRadius: '12px',
                padding: '32px',
              }}
            >
              <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#0C0C0B', marginBottom: '12px' }}>
                Étape 2 : Vérifier le code
              </h2>
              <p style={{ fontSize: '13px', color: '#6B6560', marginBottom: '24px' }}>
                Entrez le code à 6 chiffres affiché dans votre application d'authentification
              </p>

              <OTPInput
                value={code}
                onChange={setCode}
                onComplete={handleVerify}
                disabled={loading}
                error={!!error}
              />

              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  onClick={() => {
                    setStep(1);
                    setCode('');
                    setError(null);
                  }}
                  disabled={loading}
                  style={{
                    flex: 1,
                    padding: '12px 16px',
                    background: '#E8E4DF',
                    color: '#6B6560',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    opacity: loading ? 0.5 : 1,
                  }}
                >
                  Retour
                </button>
                <button
                  onClick={handleVerify}
                  disabled={loading || code.length !== 6}
                  style={{
                    flex: 1,
                    padding: '12px 16px',
                    background: loading || code.length !== 6 ? '#E8E4DF' : '#C4962A',
                    color: loading || code.length !== 6 ? '#B0AAA5' : '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: loading || code.length !== 6 ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                  onMouseEnter={(e) => {
                    if (!loading && code.length === 6) {
                      e.target.style.background = '#B07D1A';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!loading && code.length === 6) {
                      e.target.style.background = '#C4962A';
                    }
                  }}
                >
                  {loading ? (
                    <>
                      <div
                        style={{
                          width: '12px',
                          height: '12px',
                          border: '2px solid rgba(255,255,255,0.3)',
                          borderTopColor: '#fff',
                          borderRadius: '50%',
                          animation: 'spin 0.8s linear infinite',
                        }}
                      />
                      Vérification…
                    </>
                  ) : (
                    'Vérifier'
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Success */}
          {step === 3 || success ? (
            <div
              style={{
                background: 'rgba(31, 122, 77, 0.08)',
                border: '1px solid rgba(31, 122, 77, 0.3)',
                borderRadius: '12px',
                padding: '32px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  background: '#1F7A4D',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px',
                }}
              >
                <Lock size={32} color="#FFFFFF" />
              </div>
              <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#0C0C0B', marginBottom: '8px' }}>
                2FA activée ✓
              </h2>
              <p style={{ fontSize: '13px', color: '#6B6560', marginBottom: '24px' }}>
                Votre compte est désormais protégé par l'authentification à deux facteurs
              </p>
              <p style={{ fontSize: '12px', color: '#6B6560' }}>
                Redirection en cours...
              </p>
            </div>
          ) : null}

          {/* Backup codes modal */}
          {step === 1 && (
            <div
              style={{
                background: 'rgba(196, 150, 42, 0.1)',
                border: '1px solid rgba(196, 150, 42, 0.25)',
                borderRadius: '8px',
                padding: '16px',
                marginTop: '32px',
              }}
            >
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <AlertTriangle size={16} color="#C4962A" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <p style={{ fontSize: '12px', fontWeight: '600', color: '#C4962A', marginBottom: '8px' }}>
                    Codes de secours importants
                  </p>
                  <p style={{ fontSize: '12px', color: '#6B6560', lineHeight: 1.6 }}>
                    Sauvegardez vos codes de secours dans un endroit sûr. Vous en aurez besoin si
                    vous perdez accès à votre application d'authentification.
                  </p>
                  <button
                    onClick={() => setStep(2)}
                    style={{
                      marginTop: '12px',
                      fontSize: '12px',
                      color: '#C4962A',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    Afficher tous les codes →
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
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

export default TwoFASetup;
