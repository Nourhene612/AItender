// =============================================================================
// 📄 pages/settings.jsx — USER ACCOUNT SETTINGS
// =============================================================================
//
// 🎯 PURPOSE :
// Account management interface for user profile, notification preferences,
// security settings, and two-factor authentication configuration.
//
// =============================================================================

import Head from "next/head";
import { useState } from "react";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { getPageNamespaces } from "../lib/i18n-namespaces";
import { useAuth } from "../context/AuthContext";
import { withAuth } from "../lib/withAuth";
import { updateUser } from "../lib/api";
import toast from "react-hot-toast";

// Composants
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import { Card, Button, Input } from "../components/UI";
import LanguageSwitcher from "../components/LanguageSwitcher";

// Icônes
import {
  Settings,
  Bell,
  Lock,
  Eye,
  Building,
  User,
  Mail,
  Save,
  LogOut,
  Shield,
  Check,
  Globe,
} from "lucide-react";

// ========================================
// 🧩 SOUS-COMPOSANT : TOGGLE SWITCH
// ========================================

/**
 * ToggleSwitch - Interrupteur on/off stylisé
 * 
 * @param {boolean} enabled - État actuel (on/off)
 * @param {Function} onToggle - Fonction appelée au changement
 * @param {string} label - Texte du label
 * @param {string} description - Description optionnelle
 */
function ToggleSwitch({ enabled, onToggle, label, description }) {
  return (
    <div className="flex items-center justify-between p-4 rounded-lg transition-colors" style={{background: "var(--cream)", cursor: "pointer"}}>
      <div className="flex-1">
        <p className="font-medium" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", fontSize: "14px", fontWeight: "500"}}>{label}</p>
        {description && (
          <p className="text-xs mt-0.5" style={{color: "var(--text-secondary)", fontFamily: "'Plus Jakarta Sans', sans-serif"}}>{description}</p>
        )}
      </div>
      
      {/* Bouton toggle */}
      <button
        onClick={onToggle}
        className={`relative inline-flex items-center h-6 w-11 rounded-full transition-colors`}
        style={{background: enabled ? "var(--success)" : "var(--border-strong)"}}
        aria-label={label}
      >
        {/* Cercle qui se déplace */}
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${
            enabled ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

// ========================================
// 🧩 COMPOSANT PRINCIPAL
// ========================================

function SettingsPage() {
  // ========================================
  // 📊 STATE ET CONTEXTE
  // ========================================
  
  const router = useRouter();
  const { t } = useTranslation(['settings', 'common']);
  const { user, tenant, logout, updateUserProfile } = useAuth();
  
  // État du profil (éditable)
  const [profile, setProfile] = useState({
    full_name: user?.full_name || "",
    email: user?.email || "",
  });
  
  // État des préférences de notification
  const [notifications, setNotifications] = useState({
    emailNotifications: true,
    documentUpdates: true,
    teamActivity: false,
    weeklyReport: true,
  });
  
  // État de sauvegarde
  const [saving, setSaving] = useState(false);

  // ========================================
  // 🔧 FONCTIONS
  // ========================================

  /**
   * Mettre à jour un champ du profil
   * 
   * @param {string} field - Nom du champ
   * @param {string} value - Nouvelle valeur
   */
  function handleProfileChange(field, value) {
    setProfile((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  /**
   * Basculer une préférence de notification
   * 
   * @param {string} key - Clé de la préférence
   */
  function handleNotificationToggle(key) {
    setNotifications((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
    
    // Sauvegarder immédiatement (optionnel)
    toast.success(t('common.success'));
  }

  /**
   * Sauvegarder les modifications du profil
   */
  async function handleSaveProfile() {
    try {
      setSaving(true);
      
      // Validation simple
      if (!profile.full_name.trim()) {
        toast.error(t('settings:empty_name_error'));
        return;
      }
      
      // Appel API pour mettre à jour le profil
      await updateUser(user.id, {
        full_name: profile.full_name.trim(),
      });
      
      // Mettre à jour le contexte
      if (updateUserProfile) {
        updateUserProfile({ full_name: profile.full_name.trim() });
      }
      
      toast.success(t('settings:save_successful'));
      
    } catch (err) {
      toast.error(t('settings:save_error'));
      
    } finally {
      setSaving(false);
    }
  }

  /**
   * Gérer la déconnexion
   */
  function handleLogout() {
    const confirmed = window.confirm(
      t('settings:logout_confirmation')
    );
    
    if (confirmed) {
      logout();
    }
  }

  // ========================================
  // 🏗️ SECTIONS DE PARAMÈTRES
  // ========================================
  
  const settingSections = [
    {
      id: "profile",
      title: t('settings:profile_info'),
      description: t('settings:manage_personal_info'),
      icon: User,
      content: (
        <div className="space-y-4">
          <Input
            label={t('settings:full_name')}
            value={profile.full_name}
            onChange={(e) => handleProfileChange("full_name", e.target.value)}
            placeholder="Jean Dupont"
            icon={<User className="w-4 h-4" />}
          />
          
          <Input
            label={t('settings:email_address')}
            type="email"
            value={profile.email}
            disabled
            readOnly
            icon={<Mail className="w-4 h-4" />}
            helperText={t('settings:email_cannot_be_modified')}
          />
          
          <div className="pt-4" style={{borderTopColor: "var(--border)", borderTopWidth: "1px"}}>
            <Button 
              onClick={handleSaveProfile}
              disabled={saving}
            >
              <Save className="w-4 h-4 me-2" />
              {saving ? t('settings:saving') : t('settings:save_changes')}
            </Button>
          </div>
        </div>
      ),
    },
    {
      id: "organization",
      title: t('settings:organisation'),
      description: t('settings:organisation_info'),
      icon: Building,
      content: (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", fontSize: "11px", fontWeight: "600", letterSpacing: "0.05em"}}>
              {t('settings:organisation_name')}
            </label>
            <input
              value={tenant?.name || "Non disponible"}
              disabled
              readOnly
              className="w-full px-4 py-2 rounded-lg border"
              style={{borderColor: "var(--border)", background: "var(--cream)", color: "var(--text-muted)", fontFamily: "'Plus Jakarta Sans', sans-serif"}}
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", fontSize: "11px", fontWeight: "600", letterSpacing: "0.05em"}}>
              {t('settings:current_plan')}
            </label>
            <div className="flex items-center gap-2">
              <input
                value={tenant?.plan || "Standard"}
                disabled
                readOnly
                className="flex-1 px-4 py-2 rounded-lg border"
                style={{borderColor: "var(--border)", background: "var(--cream)", color: "var(--text-muted)", fontFamily: "'Plus Jakarta Sans', sans-serif"}}
              />
              <Button variant="secondary" size="sm">
                {t('settings:upgrade')}
              </Button>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", fontSize: "11px", fontWeight: "600", letterSpacing: "0.05em"}}>
              {t('settings:role')}
            </label>
            <div className="px-4 py-2 rounded-lg border" style={{borderColor: "var(--border)", background: "var(--cream)"}}>
              <span className="flex items-center gap-2" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif"}}>
                <Shield className="w-4 h-4" style={{color: "var(--amber)"}} />
                <span className="capitalize font-medium">{user?.role?.name || user?.role || "User"}</span>
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "notifications",
      title: t('settings:notifications'),
      description: t('settings:notifications_description'),
      icon: Bell,
      content: (
        <div className="space-y-2">
          <ToggleSwitch
            enabled={notifications.emailNotifications}
            onToggle={() => handleNotificationToggle("emailNotifications")}
            label={t('settings:email_notifications')}
            description={t('settings:email_notifications_desc')}
          />
          
          <ToggleSwitch
            enabled={notifications.documentUpdates}
            onToggle={() => handleNotificationToggle("documentUpdates")}
            label={t('settings:document_updates')}
            description={t('settings:document_updates_desc')}
          />

          <ToggleSwitch
            enabled={notifications.teamActivity}
            onToggle={() => handleNotificationToggle("teamActivity")}
            label={t('settings:team_activity')}
            description={t('settings:team_activity_desc')}
          />

          <ToggleSwitch
            enabled={notifications.weeklyReport}
            onToggle={() => handleNotificationToggle("weeklyReport")}
            label={t('settings:weekly_report')}
            description={t('settings:weekly_report_desc')}
          />
        </div>
      ),
    },
    {
      id: "preferences",
      title: t('settings:preferences'),
      description: t('settings:preferences_description'),
      icon: Globe,
      content: (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-3" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", fontSize: "11px", fontWeight: "600", letterSpacing: "0.05em"}}>
              {t('settings:interface_language')}
            </label>
            <LanguageSwitcher />
          </div>
          <p className="text-xs" style={{color: "var(--text-secondary)", fontFamily: "'Plus Jakarta Sans', sans-serif"}}>
            {t('settings:language_select_hint')}
          </p>
        </div>
      ),
    },
    {
      id: "security",
      title: t('settings:security'),
      description: t('settings:security_description'),
      icon: Lock,
      content: (
        <div className="space-y-3">
          <Button
            variant="secondary"
            className="w-full justify-start"
            onClick={() => toast("Fonctionnalité à venir")}
          >
            <Lock className="w-4 h-4 me-2" />
            {t('settings:change_password')}
          </Button>

          <Button
            variant="secondary"
            className="w-full justify-start"
            onClick={() => toast("Fonctionnalité à venir")}
          >
            <Eye className="w-4 h-4 me-2" />
            {t('settings:manage_sessions')}
          </Button>

          {/* 2FA Section — Show status based on totp_enabled */}
          {user?.totp_enabled ? (
            <div className="p-4 rounded-lg border flex items-center justify-between" style={{background: "var(--success-bg)", borderColor: "var(--success)"}}>
              <div className="flex items-center gap-2">
                <Check className="w-5 h-5" style={{color: "var(--success)"}} />
                <div>
                  <p className="font-medium" style={{color: "var(--success)"}}>{t('settings:2fa_enabled')}</p>
                  <p className="text-xs" style={{color: "var(--success)"}}>{t('settings:2fa_enabled_desc')}</p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => router.push("/settings/2fa-disable")}
              >
                {t('settings:disable_2fa')}
              </Button>
            </div>
          ) : (
            <Button
              variant="secondary"
              className="w-full justify-start"
              onClick={() => router.push("/settings/2fa-setup")}
            >
              <Shield className="w-4 h-4 me-2" />
              {t('settings:enable_2fa')}
            </Button>
          )}

          <div className="pt-4" style={{borderTopColor: "var(--border)", borderTopWidth: "1px"}}>
            <Button
              variant="danger"
              onClick={handleLogout}
              className="w-full justify-start"
            >
              <LogOut className="w-4 h-4 me-2" />
              {t('settings:logout')}
            </Button>
          </div>
        </div>
      ),
    },
  ];

  // ========================================
  // 🎨 RENDU
  // ========================================

  return (
    <>
      <Head>
        <title>Paramètres — TenderAI</title>
        <meta name="description" content="Gérez vos paramètres personnels" />
      </Head>

      <div className="container-main">
        <Sidebar />
        
        <main className="flex-1 flex flex-col">
          <Header />
          
          <div className="flex-1 overflow-y-auto p-6 md:p-8">
            
            {/* ========================================
                EN-TÊTE
                ======================================== */}
            <div className="mb-8">
              <h1 className="section-title flex items-center gap-2" style={{fontFamily: "'Sora', sans-serif", fontSize: "24px", fontWeight: "500", color: "var(--text-primary)"}}>
                <Settings className="w-6 h-6" style={{color: "var(--amber)"}} />
                {t('settings.title')}
              </h1>
              <p className="section-description" style={{fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: "15px", color: "var(--text-secondary)"}}>
                {t('settings.subtitle')}
              </p>
            </div>

            {/* ========================================
                SECTIONS DE PARAMÈTRES
                ======================================== */}
            <div className="space-y-6 max-w-3xl">
              {settingSections.map((section) => {
                const Icon = section.icon;
                
                return (
                  <Card key={section.id}>
                    {/* En-tête de la section */}
                    <div className="flex items-start justify-between mb-4 pb-4 border-b" style={{borderColor: "var(--border)"}}>
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg" style={{background: "rgba(196, 134, 42, 0.1)"}}>
                          <Icon className="w-5 h-5" style={{color: "var(--amber)"}} />
                        </div>
                        <div>
                          <h2 className="text-lg font-semibold" style={{color: "var(--text-primary)", fontFamily: "'Sora', sans-serif"}}>
                            {section.title}
                          </h2>
                          <p className="text-sm" style={{color: "var(--text-secondary)", fontFamily: "'Plus Jakarta Sans', sans-serif"}}>
                            {section.description}
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    {/* Contenu de la section */}
                    {section.content}
                  </Card>
                );
              })}
            </div>

            {/* ========================================
                INFO : DONNÉES ET CONFIDENTIALITÉ
                ======================================== */}
            <Card className="mt-6 max-w-3xl" style={{background: "var(--cream)"}}>
              <div className="flex items-start gap-3">
                <Shield className="w-5 h-5 flex-shrink-0 mt-0.5" style={{color: "var(--text-secondary)"}} />
                <div className="flex-1 text-sm">
                  <p className="font-medium mb-1" style={{color: "var(--text-primary)"}}>
                    {t('settings:data_protected_title')}
                  </p>
                  <p style={{color: "var(--text-secondary)"}}>
                    {t('settings:data_protected_desc')}{" "}
                    <a href="/privacy" className="hover:underline" style={{color: "var(--amber)"}}>
                      {t('settings:privacy_policy')}
                    </a>
                    .
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </main>
      </div>
    </>
  );
}

// ========================================
// 🏗️ STATIC PROPS WITH TRANSLATIONS
// ========================================
export const getServerSideProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'fr',
      getPageNamespaces('settings')
    )),
  },
})

// ========================================
// 🔒 PROTECTION DE LA ROUTE
// ========================================
export default withAuth(SettingsPage);

// =============================================================================
// 📝 NOTES PÉDAGOGIQUES
// =============================================================================
//
// 1. **Composants réutilisables** :
//    - ToggleSwitch : créer un composant pour éviter la duplication
//    - Passer les props (enabled, onToggle, label)
//    - Plus facile à maintenir et à styliser
//
// 2. **State pour formulaires complexes** :
//    - Utiliser un objet pour regrouper les champs liés
//    - Exemple : { full_name, email } pour le profil
//    - Mettre à jour avec le spread operator
//
// 3. **Champs disabled** :
//    - disabled + readOnly : champ non modifiable
//    - Styler différemment pour montrer qu'il est désactivé
//    - Utile pour les informations fixes (email, organisation)
//
// 4. **Validation avant sauvegarde** :
//    - Vérifier que les champs obligatoires sont remplis
//    - trim() pour enlever les espaces inutiles
//    - Afficher des erreurs claires si validation échoue
//
// 5. **Toggle switches** :
//    - État boolean (true/false)
//    - Animation de transition (translate-x)
//    - Feedback visuel immédiat
//
// 6. **Organisation par sections** :
//    - Regrouper les paramètres par thème
//    - Facilite la navigation et la compréhension
//    - Chaque section est indépendante
//
// 7. **Actions sensibles** :
//    - Toujours demander confirmation (déconnexion, suppression)
//    - Utiliser des couleurs distinctives (rouge pour danger)
//    - Expliquer les conséquences de l'action
//
// 8. **Feedback utilisateur** :
//    - Toast pour confirmer les actions
//    - État de chargement pendant les requêtes
//    - Messages d'erreur explicites
//
// 9. **Accessibilité** :
//    - aria-label sur les boutons sans texte
//    - Labels explicites sur tous les inputs
//    - Contraste suffisant pour la lisibilité
//
// 10. **Sauvegarde optimiste** :
//     - Pour les toggles : sauvegarder immédiatement
//     - Pour les formulaires : bouton "Sauvegarder" explicite
//     - Adapter selon l'importance des modifications
//
// =============================================================================
