import { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useAuth } from "../context/AuthContext";

const T = {
  navy: "var(--navy)",
  navyLight: "var(--navy-light)",
  navyMuted: "var(--navy-muted)",
  amber: "var(--amber)",
  amberLight: "var(--amber-light)",
  amberSoft: "var(--amber-soft)",
  amberSubtle: "var(--amber-subtle)",
  cream: "var(--cream)",
  creamDark: "var(--cream-dark)",
  white: "#FFFFFF",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  textMuted: "var(--text-muted)",
  border: "var(--border)",
  borderStrong: "var(--border-strong)",
  success: "#1E7C5A",
  successBg: "var(--success-bg)",
  infoBg: "var(--info-bg)",
  dangerBg: "var(--danger-bg)",
};

// Inline SVG Icons
const IconAnalysis = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3 12h18M3 18h18M3 6h18M6 2v20M18 2v20" strokeLinecap="round" />
  </svg>
);

const IconCompliance = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M9 12l2 2 4-4M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" strokeLinecap="round" />
  </svg>
);

const IconDeadline = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M8 7V3m8 4V3m-9 8h14M5 21h14c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2z" strokeLinecap="round" />
  </svg>
);

const IconMulTenant = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M12 2l9 5v10l-9 5-9-5V7l9-5z" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconRoles = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M16 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" strokeLinecap="round" />
  </svg>
);

const IconAudit = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconPlay = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);

export default function LandingPage() {
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      router.push("/dashboard");
    }
  }, [user, router]);

  if (user) return null;

  return (
    <>
      <Head>
        <title>TenderAI — Gérez les appels d'offres avec intelligence</title>
        <meta name="description" content="Automatisez l'analyse, la conformité et le suivi de vos marchés publics." />
        <meta property="og:title" content="TenderAI — Intelligence artificielle pour appels d'offres" />
        <meta property="og:description" content="Moins de saisie manuelle, plus de réponses gagnées." />
      </Head>

      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body { font-family: 'Plus Jakarta Sans', sans-serif; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
        .fade-in { animation: fadeIn 0.6s ease-out; }
        .pulse { animation: pulse 2s ease-in-out infinite; }
      `}</style>

      {/* ════════════════════════════════════════
          NAVIGATION
      ════════════════════════════════════════ */}
      <nav style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
        background: T.white, borderBottom: `1px solid ${T.border}`,
        padding: "14px 40px", display: "flex", alignItems: "center",
        justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontFamily: "'Sora', sans-serif", fontSize: "18px", fontWeight: 600, color: T.textPrimary }}>
            Tender<span style={{ color: T.amber }}>AI</span>
          </span>
        </div>

        <div style={{ display: "flex", gap: "40px", flex: 1, justifyContent: "center" }}>
          {["Fonctionnalités", "Tarifs", "Documentation", "À propos"].map(link => (
            <a key={link} href="#" style={{
              fontSize: "15px", fontWeight: 600, color: T.textSecondary, textDecoration: "none",
              fontFamily: "'Plus Jakarta Sans', sans-serif", transition: "color 0.2s",
              borderBottom: "2px solid transparent", paddingBottom: "4px",
            }}
              onMouseEnter={e => e.target.style.color = T.amber}
              onMouseLeave={e => e.target.style.color = T.textSecondary}
            >{link}</a>
          ))}
        </div>

        <div style={{ display: "flex", gap: "12px" }}>
          <button onClick={() => router.push("/login")} style={{
            background: "transparent", border: `1px solid ${T.border}`, color: T.textSecondary,
            padding: "8px 16px", borderRadius: "8px", fontSize: "13px", fontFamily: "'Plus Jakarta Sans', sans-serif",
            cursor: "pointer", transition: "all 0.2s",
          }}
            onMouseEnter={e => { e.target.style.borderColor = T.amber; e.target.style.color = T.amber; }}
            onMouseLeave={e => { e.target.style.borderColor = T.border; e.target.style.color = T.textSecondary; }}
          >Se connecter</button>
          <button onClick={() => router.push("/login")} style={{
            background: T.amber, color: T.white, border: "none", padding: "8px 16px",
            borderRadius: "8px", fontSize: "13px", fontFamily: "'Sora', sans-serif", fontWeight: 600,
            cursor: "pointer", transition: "background 0.2s",
          }}
            onMouseEnter={e => e.target.style.background = "var(--amber-light)"}
            onMouseLeave={e => e.target.style.background = T.amber}
          >Essai gratuit →</button>
        </div>
      </nav>

      {/* ════════════════════════════════════════
          HERO SECTION
      ════════════════════════════════════════ */}
      <section style={{ background: T.cream, paddingTop: "140px", paddingBottom: "100px", paddingLeft: "40px", paddingRight: "40px", textAlign: "center" }}>
        <div style={{ maxWidth: "800px", margin: "0 auto", animation: "fadeIn 0.6s" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "8px",
            background: T.amberSoft, border: `1px solid rgba(196,134,42,0.3)`,
            borderRadius: "20px", padding: "6px 14px", marginBottom: "24px",
            fontFamily: "'JetBrains Mono', monospace", fontSize: "11px", color: T.amber,
          }}>
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: T.amber }}></span>
            Nouveau — Analyse NLP des appels d'offres
          </div>

          <h1 style={{
            fontFamily: "'Sora', sans-serif", fontSize: "56px", fontWeight: 600, color: T.textPrimary,
            letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: "28px",
          }}>
            Gérez vos appels d'offres avec l'<span style={{ fontStyle: "italic", color: T.amber }}>intelligence</span> qu'ils méritent
          </h1>

          <p style={{
            fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: "20px", color: T.textMuted,
            maxWidth: "540px", margin: "0 auto 40px", lineHeight: 1.7,
          }}>
            TenderAI automatise l'analyse, la conformité et le suivi de vos marchés publics. Moins de saisie manuelle, plus de réponses gagnées.
          </p>

          <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginBottom: "28px" }}>
            <button onClick={() => router.push("/login")} style={{
              background: T.amber, color: T.white, border: "none", padding: "16px 36px",
              borderRadius: "8px", fontSize: "16px", fontFamily: "'Sora', sans-serif", fontWeight: 600,
              cursor: "pointer", transition: "background 0.2s", height: "56px", display: "flex", alignItems: "center",
            }}
              onMouseEnter={e => e.target.style.background = "var(--amber-light)"}
              onMouseLeave={e => e.target.style.background = T.amber}
            >Commencer gratuitement</button>

            <button onClick={() => router.push("/login")} style={{
              background: T.white, border: `2px solid ${T.navy}`, color: T.navy,
              padding: "16px 36px", borderRadius: "8px", fontSize: "16px", fontFamily: "'Sora', sans-serif", fontWeight: 600,
              cursor: "pointer", display: "flex", alignItems: "center", gap: "8px", transition: "all 0.2s", height: "56px",
            }}
              onMouseEnter={e => { e.target.style.borderColor = T.navy; e.target.style.background = "#F8F6F1"; }}
              onMouseLeave={e => { e.target.style.borderColor = T.navy; e.target.style.background = T.white; }}
            ><IconPlay /> Voir la démo</button>
          </div>

          <p style={{
            fontSize: "12px", color: T.textMuted, fontFamily: "'JetBrains Mono', monospace",
          }}>
            Enterprise-grade Security  ·  Multi-tenant Architecture  ·  SOC2 Compliant · ISO 27001
          </p>
        </div>
      </section>

      {/* ════════════════════════════════════════
          PRODUCT PREVIEW
      ════════════════════════════════════════ */}
      <section style={{ background: T.cream, padding: "0 40px 80px", display: "flex", justifyContent: "center" }}>
        <div style={{
          maxWidth: "1000px", width: "100%", borderRadius: "12px", overflow: "hidden",
          boxShadow: "0 20px 40px rgba(0,0,0,0.08)", background: T.white,
        }}>
          {/* Browser bar */}
          <div style={{
            background: T.white, borderBottom: `1px solid ${T.border}`,
            padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px",
          }}>
            <div style={{ display: "flex", gap: "6px" }}>
              {["#FF5F56", "#FFBD2E", "#27C93F"].map((color, i) => (
                <div key={i} style={{
                  width: "12px", height: "12px", borderRadius: "50%", background: color,
                }}></div>
              ))}
            </div>
            <div style={{
              flex: 1, margin: "0 16px", fontSize: "12px", color: T.textMuted,
              fontFamily: "'Plus Jakarta Sans', sans-serif",
            }}>app.tenderai.tn/dashboard</div>
          </div>

          {/* Content */}
          <div style={{ display: "grid", gridTemplateColumns: "210px 1fr", minHeight: "400px" }}>
            {/* Sidebar */}
            <div style={{ background: T.navy, color: T.white, padding: "20px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "20px" }}>
                <div style={{ width: "18px", height: "18px", borderRadius: "4px", background: T.amber, fontSize: "10px", fontWeight: 700 }}>📋</div>
                <span style={{ fontSize: "12px", fontWeight: 600, fontFamily: "'Sora', sans-serif" }}>AI</span>
              </div>

              <div style={{ background: "rgba(196,134,42,0.12)", borderRadius: "6px", padding: "10px", marginBottom: "24px", fontSize: "11px" }}>
                <div style={{ fontWeight: 600, marginBottom: "2px" }}>Tenant A</div>
                <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "10px" }}>Professional</div>
              </div>

              {["Tableau de bord", "Documents", "Analyse", "Équipe", "Paramètres"].map((item, i) => (
                <div key={i} style={{
                  padding: "8px 10px", marginBottom: "6px", borderRadius: "6px",
                  fontSize: "11px", cursor: "pointer",
                  background: i === 0 ? "rgba(196,134,42,0.15)" : "transparent",
                  color: i === 0 ? T.amberLight : "rgba(255,255,255,0.6)",
                  transition: "all 0.2s",
                }}>
                  {item}
                </div>
              ))}
            </div>

            {/* Main content */}
            <div style={{ background: T.cream, padding: "24px 32px" }}>
              <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: "16px", fontWeight: 600, color: T.textPrimary, marginBottom: "4px" }}>
                    Bonjour, Hamed
                  </h3>
                  <p style={{ fontSize: "12px", color: T.textMuted }}>Tableau de bord d'analyse</p>
                </div>
                <button style={{
                  background: T.amber, color: T.white, border: "none", padding: "8px 16px",
                  borderRadius: "6px", fontSize: "12px", fontFamily: "'Sora', sans-serif", fontWeight: 600,
                  cursor: "pointer",
                }}>+ Importer</button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "24px" }}>
                {[
                  { label: "Documents", value: "24" },
                  { label: "Complétés", value: "18" },
                  { label: "En cours", value: "4" },
                  { label: "Conformité", value: "87%" },
                ].map(stat => (
                  <div key={stat.label} style={{
                    background: T.white, border: `1px solid ${T.border}`, borderRadius: "8px",
                    padding: "12px", textAlign: "center",
                  }}>
                    <div style={{ fontSize: "18px", fontWeight: 600, color: T.textPrimary, marginBottom: "4px" }}>
                      {stat.value}
                    </div>
                    <div style={{ fontSize: "11px", color: T.textMuted }}>
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ background: T.white, borderRadius: "8px", border: `1px solid ${T.border}`, overflow: "hidden" }}>
                <table style={{ width: "100%", fontSize: "12px" }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${T.border}`, background: T.cream }}>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, color: T.textSecondary }}>Document</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, color: T.textSecondary }}>Statut</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, color: T.textSecondary }}>Deadline</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, color: T.textSecondary }}>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { doc: "Appel d'offres n°241", status: "Complété", deadline: "15 mar", score: "94%" },
                      { doc: "Cahier des charges A", status: "En cours", deadline: "22 mar", score: "67%" },
                      { doc: "Specs techniques B", status: "Indexé", deadline: "28 mar", score: "82%" },
                    ].map((row, i) => (
                      <tr key={i} style={{ borderBottom: i < 2 ? `1px solid ${T.border}` : "none" }}>
                        <td style={{ padding: "10px 12px", color: T.textPrimary, fontWeight: 500 }}>{row.doc}</td>
                        <td style={{ padding: "10px 12px" }}>
                          <span style={{
                            padding: "4px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: 600,
                            background: row.status === "Complété" ? T.successBg : row.status === "En cours" ? T.infoBg : T.amberSoft,
                            color: row.status === "Complété" ? T.success : row.status === "En cours" ? "#2D52A8" : T.amber,
                          }}>
                            {row.status}
                          </span>
                        </td>
                        <td style={{ padding: "10px 12px", color: T.textMuted }}>{row.deadline}</td>
                        <td style={{ padding: "10px 12px", color: T.textPrimary, fontWeight: 600 }}>{row.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          CLIENT LOGOS
      ════════════════════════════════════════ */}
      <section style={{ background: T.white, padding: "48px 40px", textAlign: "center", borderBottom: `1px solid ${T.border}` }}>
        <p style={{
          fontFamily: "'Sora', sans-serif", fontSize: "11px", fontWeight: 600, letterSpacing: "0.1em",
          textTransform: "uppercase", color: T.textMuted, marginBottom: "24px",
        }}>
          Utilisé par des équipes en Tunisie et au Maghreb
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
          {["STEG", "SONEDE", "TUNISIE TELECOM", "OTC", "CNAM"].map(org => (
            <div key={org} style={{
            padding: "10px 20px", background: T.creamDark, border: `1px solid ${T.border}`,
            borderRadius: "8px", fontSize: "15px", color: T.textSecondary,
              fontFamily: "'Sora', sans-serif", fontWeight: 500,
            }}>
              {org}
            </div>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════════
          FEATURES
      ════════════════════════════════════════ */}
      <section style={{ background: T.cream, padding: "88px 40px", textAlign: "center" }}>
        <p style={{
          fontFamily: "'Sora', sans-serif", fontSize: "11px", fontWeight: 600, color: T.amber,
          textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "12px",
        }}>
          Fonctionnalités
        </p>
        <h2 style={{
          fontFamily: "'Sora', sans-serif", fontSize: "44px", fontWeight: 600, color: T.textPrimary,
          marginBottom: "56px", maxWidth: "700px", margin: "0 auto 56px", lineHeight: 1.2,
        }}>
          Tout ce dont vous avez besoin
        </h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "32px", maxWidth: "1100px", margin: "0 auto" }}>
          {[
            { Icon: IconAnalysis, title: "Analyse NLP automatique", desc: "Traitement intelligent des documents", bg: T.amberSoft },
            { Icon: IconCompliance, title: "Score de conformité", desc: "Vérification instantanée des critères", bg: T.successBg },
            { Icon: IconDeadline, title: "Suivi des deadlines", desc: "Alertes et calendrier synchronisé", bg: T.infoBg },
            { Icon: IconMulTenant, title: "Multi-tenant sécurisé", desc: "Isolation complète des données", bg: T.amberSoft },
            { Icon: IconRoles, title: "Gestion des rôles", desc: "Contrôle d'accès granulaire", bg: T.creamDark },
            { Icon: IconAudit, title: "Audit trail complet", desc: "Traçabilité de toutes les actions", bg: T.successBg },
          ].map(({ Icon, title, desc, bg }, i) => (
            <div key={i} style={{
              background: T.white, border: `1px solid ${T.border}`, borderRadius: "12px",
              padding: "32px", textAlign: "left", boxShadow: "0 1px 3px rgba(0,0,0,0.05)", transition: "transform 0.2s",
            }}
              onMouseEnter={e => e.currentTarget.style.transform = "translateY(-4px)"}
              onMouseLeave={e => e.currentTarget.style.transform = "translateY(0)"}
            >
              <div style={{
                width: "48px", height: "48px", borderRadius: "10px", background: bg,
                display: "flex", alignItems: "center", justifyContent: "center",
                color: i === 1 || i === 5 ? T.success : i === 2 ? "#2D52A8" : T.amber,
                marginBottom: "20px", fontSize: "24px",
              }}>
                <Icon />
              </div>
              <h3 style={{
                fontFamily: "'Sora', sans-serif", fontSize: "17px", fontWeight: 600,
                color: T.textPrimary, marginBottom: "12px",
              }}>
                {title}
              </h3>
              <p style={{
                fontSize: "15px", color: T.textMuted, fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.6,
              }}>
                {desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════════
          HOW IT WORKS
      ════════════════════════════════════════ */}
      <section style={{ background: T.white, padding: "88px 40px" }}>
        <div style={{ maxWidth: "860px", margin: "0 auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "40px" }}>
            {[
              { num: "01", title: "Importer documents", desc: "Chargez vos appels d'offres en PDF, Word ou texte" },
              { num: "02", title: "Analyse automatique", desc: "L'IA traite et extrait les informations clés" },
              { num: "03", title: "Conformité vérifiée", desc: "Recevez un rapport de conformité détaillé" },
            ].map((step, i) => (
              <div key={i} style={{ textAlign: "center" }}>
                <div style={{
                  width: "44px", height: "44px", borderRadius: "50%", background: T.navy,
                  color: T.white, display: "flex", alignItems: "center", justifyContent: "center",
                  margin: "0 auto 16px", fontFamily: "'Sora', sans-serif", fontSize: "18px", fontWeight: 700,
                }}>
                  {step.num}
                </div>
                <h3 style={{
                  fontFamily: "'Sora', sans-serif", fontSize: "17px", fontWeight: 600,
                  color: T.textPrimary, marginBottom: "12px",
                }}>
                  {step.title}
                </h3>
                <p style={{
                  fontSize: "15px", color: T.textMuted, fontFamily: "'Plus Jakarta Sans', sans-serif",
                  lineHeight: 1.7,
                }}>
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          PRICING
      ════════════════════════════════════════ */}
      <section style={{ background: T.cream, padding: "80px 40px" }}>
        <h2 style={{
          fontFamily: "'Sora', sans-serif", fontSize: "44px", fontWeight: 600, color: T.textPrimary,
          textAlign: "center", marginBottom: "56px", lineHeight: 1.2,
        }}>
          Tarification simple
        </h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "32px", maxWidth: "1100px", margin: "0 auto" }}>
          {[
            {
              name: "Fondements",
              description: "Pour les équipes chargées des propositions de petite taille ou axées sur la vente.",
              price: "60",
              features: ["Jusqu'à 10 documents/mois", "Support par email", "Rapports basiques"]
            },
            {
              name: "Version avancée",
              description: "Pour les équipes centralisées et collaboratives.",
              price: "290",
              features: ["Analysez en illimité", "Support prioritaire", "Rapports avancés", "Multi-tenant illimité", "API access"],
              popular: true
            },
            {
              name: "Entreprise",
              description: "Pour les entreprises internationales comptant plusieurs équipes.",
              price: "Custom",
              features: ["Solution personnalisée", "Intégrations sur mesure", "Support 24/7", "SLA garanti"]
            },
          ].map(plan => (
            <div key={plan.name} style={{
              background: T.white, border: plan.popular ? `2px solid ${T.amber}` : `1px solid ${T.border}`,
              borderRadius: "12px", padding: "40px 28px", position: "relative", boxShadow: plan.popular ? "0 10px 30px rgba(196,134,42,0.1)" : "0 2px 8px rgba(0,0,0,0.04)",
              transition: "transform 0.2s",
            }}
              onMouseEnter={e => { if (plan.popular) e.currentTarget.style.transform = "translateY(-6px)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; }}
            >
              {plan.popular && (
                <div style={{
                  position: "absolute", top: "-12px", left: "50%", transform: "translateX(-50%)",
                  background: T.amber, color: T.white, padding: "4px 12px", borderRadius: "4px",
                  fontSize: "11px", fontWeight: 600, fontFamily: "'Sora', sans-serif",
                }}>
                  Les plus populaires
                </div>
              )}

              <h3 style={{
                fontFamily: "'Sora', sans-serif", fontSize: "20px", fontWeight: 600, color: T.textPrimary,
                marginBottom: "12px",
              }}>
                {plan.name}
              </h3>

              <p style={{
                fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: "14px", color: T.textMuted,
                marginBottom: "28px", lineHeight: 1.6,
              }}>
                {plan.description}
              </p>

              <div style={{ marginBottom: "32px" }}>
                <span style={{
                  fontFamily: "'Sora', sans-serif", fontSize: "48px", fontWeight: 600, color: T.textPrimary,
                }}>
                  {plan.price}
                </span>
                {plan.price !== "Custom" && (
                  <span style={{ fontSize: "16px", color: T.textMuted, marginLeft: "8px" }}>TND/mois</span>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginBottom: "32px" }}>
                {plan.features.map((feature, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "15px", color: T.textMuted, lineHeight: 1.5 }}>
                    <div style={{
                      width: "22px", height: "22px", borderRadius: "4px", background: T.successBg,
                      color: T.success, display: "flex", alignItems: "center", justifyContent: "center",
                      fontWeight: 700, fontSize: "13px", flexShrink: 0, marginTop: "2px",
                    }}>✓</div>
                    <span>{feature}</span>
                  </div>
                ))}
              </div>

              <button style={{
                width: "100%", padding: "14px 20px", borderRadius: "8px", fontSize: "15px", height: "54px",
                fontFamily: "'Sora', sans-serif", fontWeight: 600, cursor: "pointer",
                border: plan.popular ? "none" : `1px solid ${T.borderStrong}`,
                background: plan.popular ? T.navy : "transparent",
                color: plan.popular ? T.white : T.textSecondary,
                transition: "all 0.2s", display: "flex", alignItems: "center", justifyContent: "center",
              }}
                onMouseEnter={e => {
                  if (plan.popular) e.target.style.background = "var(--navy-light)";
                  else e.target.style.color = T.textPrimary;
                }}
                onMouseLeave={e => {
                  if (plan.popular) e.target.style.background = T.navy;
                  else e.target.style.color = T.textSecondary;
                }}
              >
                {plan.price === "Custom" ? "Nous contacter" : "Commencer"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════════
          CTA FINAL
      ════════════════════════════════════════ */}
      <section style={{ background: T.navy, padding: "88px 40px", textAlign: "center", color: T.white }}>
        <h2 style={{
          fontFamily: "'Sora', sans-serif", fontSize: "44px", fontWeight: 600, marginBottom: "16px", lineHeight: 1.2,
        }}>
          Prêt à transformer vos appels d'<span style={{ color: T.amberLight }}>offres</span>?
        </h2>
        <p style={{
          fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: "18px", color: "rgba(255,255,255,0.65)",
          marginBottom: "48px", maxWidth: "650px", margin: "0 auto 48px", lineHeight: 1.7,
        }}>
          Rejoignez les équipes qui gagnent du temps et remportent plus de marchés publics grâce à l'intelligence artificielle.
        </p>

        <div style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={() => router.push("/login")} style={{
            background: T.amber, color: T.white, border: "none", padding: "16px 36px",
            borderRadius: "8px", fontSize: "16px", fontFamily: "'Sora', sans-serif", fontWeight: 600,
            cursor: "pointer", transition: "background 0.2s", height: "56px", display: "flex", alignItems: "center",
          }}
            onMouseEnter={e => e.target.style.background = "var(--amber-light)"}
            onMouseLeave={e => e.target.style.background = T.amber}
          >Démarrer gratuitement →</button>

          <button onClick={() => router.push("/login")} style={{
            background: "transparent", border: "1px solid rgba(255,255,255,0.3)", color: "rgba(255,255,255,0.8)",
            padding: "16px 36px", borderRadius: "8px", fontSize: "16px", fontFamily: "'Plus Jakarta Sans', sans-serif", height: "56px", display: "flex", alignItems: "center",
            cursor: "pointer", transition: "all 0.2s",
          }}
            onMouseEnter={e => { e.target.style.borderColor = "rgba(255,255,255,0.5)"; e.target.style.color = "rgba(255,255,255,0.95)"; }}
            onMouseLeave={e => { e.target.style.borderColor = "rgba(255,255,255,0.3)"; e.target.style.color = "rgba(255,255,255,0.8)"; }}
          >Voir une démo</button>
        </div>
      </section>

      
      {/* ════════════════════════════════════════
          FOOTER
      ════════════════════════════════════════ */}
      <footer style={{
        background: T.navy, borderTop: "1px solid rgba(255,255,255,0.08)",
        padding: "40px", display: "flex", justifyContent: "space-between", alignItems: "center",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "rgba(255,255,255,0.35)", fontFamily: "'Sora', sans-serif" }}>
          © 2026 TenderAI
        </div>

        <div style={{ display: "flex", gap: "24px", fontSize: "12px", color: "rgba(255,255,255,0.35)", fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          {["Confidentialité", "CGU", "Documentation", "Contact"].map(link => (
            <a key={link} href="#" style={{ textDecoration: "none", color: "inherit", transition: "color 0.2s" }}
              onMouseEnter={e => e.target.style.color = "rgba(255,255,255,0.7)"}
              onMouseLeave={e => e.target.style.color = "rgba(255,255,255,0.35)"}
            >{link}</a>
          ))}
        </div>
      </footer>
    </>
  );
}

export const getStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "fr", ["common"])),
  },
});
