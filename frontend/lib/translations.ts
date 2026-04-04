// =============================================================================
// lib/translations.ts — Static translation dictionary
// =============================================================================
// Two-layer translation approach:
//   1. Static dictionary → instant (no API call)
//   2. API fallback → only for missing keys
//
// Add keys here for all UI strings to keep the app fast and responsive.
// =============================================================================

export type Language = "fr" | "en" | "ar";

export interface Translations {
  [key: string]: string;
}

export type TranslationDict = {
  [key in Language]: Translations;
};

export const translations: TranslationDict = {
  fr: {
    // ─── Navigation / Header
    "settings": "Paramètres",
    "logout": "Déconnexion",
    "language": "Langue",
    "profile": "Profil",

    // ─── Sidebar
    "navigation": "Navigation",
    "administration": "Administration",
    "dashboard": "Tableau de bord",
    "documents": "Documents",
    "users": "Utilisateurs",
    "audit_trail": "Audit trail",
    "parameters": "Paramètres",

    // ─── Login Page
    "sign_in": "Connexion",
    "sign_in_description": "Entrez vos identifiants pour accéder à votre tableau de bord",
    "email": "Email",
    "password": "Mot de passe",
    "password_placeholder": "••••••••",
    "email_placeholder": "vous@organisation.tn",
    "please_fill_all_fields": "Veuillez remplir tous les champs.",
    "incorrect_credentials": "Email ou mot de passe incorrect.",
    "sign_in_button": "Se connecter",
    "loading": "Chargement...",

    // ─── Document Statuses
    "status_completed": "Complété",
    "status_indexed": "Indexé",
    "status_processing": "En cours",
    "status_uploaded": "Importé",
    "status_pending": "En attente",

    // ─── Upload Page
    "upload_only_pdf": "Seuls les fichiers PDF sont acceptés",
    "file_too_large": "Le fichier est trop volumineux (max 50MB)",
    "document_title": "Titre du document",
    "reference": "Référence",
    "deadline": "Échéance",
    "budget": "Budget",
    "upload_button": "Télécharger",
    "uploading": "Téléchargement en cours...",

    // ─── Dashboard
    "welcome": "Bienvenue",
    "refresh": "Actualiser",
    "import_tender": "Importer un appel d'offres",
    "recent_documents": "Documents récents",
    "recent_documents_desc": "Vos appels d'offres récemment importés",
    "view_all": "Voir tout",
    "statistics": "Statistiques",
    "total_documents": "Documents totaux",
    "processing_documents": "En traitement",
    "completed_tenders": "Appels complétés",
    "avg_compliance": "Score moyen conformité",
    "next_deadline": "Prochaine deadline",

    // ─── Documents Page
    "my_documents": "Mes documents",
    "my_tenders": "Appels d'offres",
    "user": "Utilisateur",
    "created": "Créé",
    "name": "Nom",
    "status": "Statut",
    "score": "Score",
    "retry": "Réessayer",
    "empty_documents": "Aucun document pour le moment",
    "start_importing": "Commencez par importer un appel d'offres",
    "search": "Rechercher",
    "filter": "Filtrer",
    "actions": "Actions",
    "delete": "Supprimer",
    "view": "Voir",
    "edit": "Modifier",
    "save": "Enregistrer",
    "cancel": "Annuler",
    "no_documents": "Aucun document trouvé",
    "no_results": "Aucun résultat",
    "all_statuses": "Tous les statuts",
    "all_roles": "Tous les rôles",
    "search_name_email": "Rechercher par nom ou email...",
    "manage_users": "Gérez les utilisateurs de",
    "no_user_found": "Aucun utilisateur trouvé",
    "no_user": "Aucun utilisateur",
    "update_filters": "Modifiez vos filtres",
    "create_user_start": "Créez un utilisateur pour commencer",
    "confirm_delete_user": "Êtes-vous sûr de vouloir supprimer cet utilisateur ?",
    "error_loading_users": "Erreur lors du chargement des utilisateurs",
    "delete_title": "Supprimer",

    // ─── Settings Page
    "preferences": "Préférences",
    "account_information": "Informations du compte",
    "organization": "Organisation",
    "notifications": "Notifications",
    "security": "Sécurité",
    "profile_information": "Informations du profil",
    "full_name": "Nom complet",
    "organization_name": "Nom de l'organisation",
    "current_plan": "Plan actuel",
    "role": "Rôle",
    "email_notifications": "Notifications par email",
    "document_updates": "Mises à jour de documents",
    "team_activity": "Activité de l'équipe",
    "weekly_report": "Rapport hebdomadaire",
    "change_password": "Changer le mot de passe",
    "manage_sessions": "Gérer les sessions actives",
    "two_factor_auth": "Authentification à deux facteurs",
    "enable_2fa": "Activer l'authentification à deux facteurs",
    "disable_2fa": "Désactiver",
    "2fa_enabled": "Authentification à deux facteurs activée",
    "your_account_is_protected": "Votre compte est protégé",
    "language_preference": "Langue de l'application",
    "select_language": "Sélectionnez votre langue préférée",

    // ─── Language Selector
    "french": "Français",
    "english": "English",
    "arabic": "العربية",

    // ─── Common UI
    "yes": "Oui",
    "no": "Non",
    "ok": "OK",
    "success": "Succès",
    "error": "Erreur",
    "warning": "Avertissement",
    "loading_msg": "Chargement...",
    "processing": "Traitement...",
    "done": "Terminé",
    "next": "Suivant",
    "previous": "Précédent",
    "back": "Retour",
    "close": "Fermer",
    "confirm": "Confirmer",
    "are_you_sure": "Êtes-vous sûr ?",
  },

  en: {
    // ─── Navigation / Header
    "settings": "Settings",
    "logout": "Logout",
    "language": "Language",
    "profile": "Profile",

    // ─── Sidebar
    "navigation": "Navigation",
    "administration": "Administration",
    "dashboard": "Dashboard",
    "documents": "Documents",
    "users": "Users",
    "audit_trail": "Audit Trail",
    "parameters": "Settings",

    // ─── Login Page
    "sign_in": "Sign In",
    "sign_in_description": "Enter your credentials to access your dashboard",
    "email": "Email",
    "password": "Password",
    "password_placeholder": "••••••••",
    "email_placeholder": "you@organization.tn",
    "please_fill_all_fields": "Please fill in all fields.",
    "incorrect_credentials": "Incorrect email or password.",
    "sign_in_button": "Sign In",
    "loading": "Loading...",

    // ─── Document Statuses
    "status_completed": "Completed",
    "status_indexed": "Indexed",
    "status_processing": "Processing",
    "status_uploaded": "Uploaded",
    "status_pending": "Pending",

    // ─── Upload Page
    "upload_only_pdf": "Only PDF files are accepted",
    "file_too_large": "File is too large (max 50MB)",
    "document_title": "Document Title",
    "reference": "Reference",
    "deadline": "Deadline",
    "budget": "Budget",
    "upload_button": "Upload",
    "uploading": "Uploading...",

    // ─── Dashboard
    "welcome": "Welcome",
    "refresh": "Refresh",
    "import_tender": "Import Tender",
    "recent_documents": "Recent Documents",
    "recent_documents_desc": "Your recently imported tenders",
    "view_all": "View All",
    "statistics": "Statistics",
    "total_documents": "Total Documents",
    "processing_documents": "Processing Documents",
    "completed_tenders": "Completed Tenders",
    "avg_compliance": "Average Compliance Score",
    "next_deadline": "Next Deadline",

    // ─── Documents Page
    "my_documents": "My Documents",
    "my_tenders": "Tenders",
    "user": "User",
    "created": "Created",
    "name": "Name",
    "status": "Status",
    "score": "Score",
    "retry": "Retry",
    "empty_documents": "No documents yet",
    "start_importing": "Start by importing a tender",
    "search": "Search",
    "filter": "Filter",
    "actions": "Actions",
    "delete": "Delete",
    "view": "View",
    "edit": "Edit",
    "save": "Save",
    "cancel": "Cancel",
    "no_documents": "No documents found",
    "no_results": "No results",
    "all_statuses": "All Statuses",
    "all_roles": "All Roles",
    "search_name_email": "Search by name or email...",
    "manage_users": "Manage users for",
    "no_user_found": "No users found",
    "no_user": "No users",
    "update_filters": "Update your filters",
    "create_user_start": "Create a user to begin",
    "confirm_delete_user": "Are you sure you want to delete this user?",
    "error_loading_users": "Error loading users",
    "delete_title": "Delete",

    // ─── Settings Page
    "preferences": "Preferences",
    "account_information": "Account Information",
    "organization": "Organization",
    "notifications": "Notifications",
    "security": "Security",
    "profile_information": "Profile Information",
    "full_name": "Full Name",
    "organization_name": "Organization Name",
    "current_plan": "Current Plan",
    "role": "Role",
    "email_notifications": "Email Notifications",
    "document_updates": "Document Updates",
    "team_activity": "Team Activity",
    "weekly_report": "Weekly Report",
    "change_password": "Change Password",
    "manage_sessions": "Manage Active Sessions",
    "two_factor_auth": "Two-Factor Authentication",
    "enable_2fa": "Enable Two-Factor Authentication",
    "disable_2fa": "Disable",
    "2fa_enabled": "Two-Factor Authentication Enabled",
    "your_account_is_protected": "Your account is protected",
    "language_preference": "Application Language",
    "select_language": "Select your preferred language",

    // ─── Language Selector
    "french": "Français",
    "english": "English",
    "arabic": "العربية",

    // ─── Common UI
    "yes": "Yes",
    "no": "No",
    "ok": "OK",
    "success": "Success",
    "error": "Error",
    "warning": "Warning",
    "loading_msg": "Loading...",
    "processing": "Processing...",
    "done": "Done",
    "next": "Next",
    "previous": "Previous",
    "back": "Back",
    "close": "Close",
    "confirm": "Confirm",
    "are_you_sure": "Are you sure?",
  },

  ar: {
    // ─── Navigation / Header
    "settings": "الإعدادات",
    "logout": "تسجيل الخروج",
    "language": "اللغة",
    "profile": "الملف الشخصي",

    // ─── Sidebar
    "navigation": "الملاحة",
    "administration": "الإدارة",
    "dashboard": "لوحة التحكم",
    "documents": "الوثائق",
    "users": "المستخدمون",
    "audit_trail": "سجل الفحص",
    "parameters": "الإعدادات",

    // ─── Login Page
    "sign_in": "تسجيل الدخول",
    "sign_in_description": "أدخل بيانات اعتمادك للوصول إلى لوحة التحكم",
    "email": "البريد الإلكتروني",
    "password": "كلمة المرور",
    "password_placeholder": "••••••••",
    "email_placeholder": "you@organization.tn",
    "please_fill_all_fields": "يرجى ملء جميع الحقول.",
    "incorrect_credentials": "بريد إلكتروني أو كلمة مرور غير صحيحة.",
    "sign_in_button": "تسجيل الدخول",
    "loading": "جاري التحميل...",

    // ─── Document Statuses
    "status_completed": "مكتمل",
    "status_indexed": "مفهرس",
    "status_processing": "قيد المعالجة",
    "status_uploaded": "تم التحميل",
    "status_pending": "قيد الانتظار",

    // ─── Upload Page
    "upload_only_pdf": "يتم قبول ملفات PDF فقط",
    "file_too_large": "الملف كبير جدًا (الحد الأقصى 50 ميجابايت)",
    "document_title": "عنوان الوثيقة",
    "reference": "المرجعية",
    "deadline": "آخر موعد",
    "budget": "الميزانية",
    "upload_button": "تحميل",
    "uploading": "جاري التحميل...",

    // ─── Dashboard
    "welcome": "أهلا وسهلا",
    "refresh": "تحديث",
    "import_tender": "استيراد عطاء",
    "recent_documents": "الوثائق الحديثة",
    "recent_documents_desc": "عطاءاتك المستوردة مؤخرًا",
    "view_all": "عرض الكل",
    "statistics": "الإحصائيات",
    "total_documents": "إجمالي الوثائق",
    "processing_documents": "الوثائق قيد المعالجة",
    "completed_tenders": "العطاءات المكتملة",
    "avg_compliance": "متوسط درجة الامتثال",
    "next_deadline": "الموعد النهائي التالي",

    // ─── Documents Page
    "my_documents": "وثائقي",
    "my_tenders": "العطاءات",
    "user": "مستخدم",
    "created": "تم الإنشاء",
    "name": "الاسم",
    "status": "الحالة",
    "score": "النتيجة",
    "retry": "إعادة المحاولة",
    "empty_documents": "لا توجد وثائق حالياً",
    "start_importing": "ابدأ باستيراد عطاء",
    "search": "بحث",
    "filter": "تصفية",
    "actions": "الإجراءات",
    "delete": "حذف",
    "view": "عرض",
    "edit": "تعديل",
    "save": "حفظ",
    "cancel": "إلغاء",
    "no_documents": "لم يتم العثور على وثائق",
    "no_results": "لا توجد نتائج",
    "all_statuses": "جميع الحالات",
    "all_roles": "جميع الأدوار",
    "search_name_email": "ابحث بالاسم أو البريد الإلكتروني...",
    "manage_users": "إدارة المستخدمين ل",
    "no_user_found": "لم يتم العثور على مستخدمين",
    "no_user": "لا توجد مستخدمين",
    "update_filters": "حدّث المرشحات",
    "create_user_start": "أنشئ مستخدماً للبدء",
    "confirm_delete_user": "هل أنت متأكد من حذف هذا المستخدم؟",
    "error_loading_users": "خطأ في تحميل المستخدمين",
    "delete_title": "حذف",

    // ─── Settings Page
    "preferences": "التفضيلات",
    "account_information": "معلومات الحساب",
    "organization": "المنظمة",
    "notifications": "الإخطارات",
    "security": "الأمان",
    "profile_information": "معلومات الملف الشخصي",
    "full_name": "الاسم الكامل",
    "organization_name": "اسم المنظمة",
    "current_plan": "الخطة الحالية",
    "role": "الدور",
    "email_notifications": "إخطارات البريد الإلكتروني",
    "document_updates": "تحديثات الوثائق",
    "team_activity": "نشاط الفريق",
    "weekly_report": "التقرير الأسبوعي",
    "change_password": "تغيير كلمة المرور",
    "manage_sessions": "إدارة الجلسات النشطة",
    "two_factor_auth": "المصادقة الثنائية",
    "enable_2fa": "تفعيل المصادقة الثنائية",
    "disable_2fa": "تعطيل",
    "2fa_enabled": "تم تفعيل المصادقة الثنائية",
    "your_account_is_protected": "حسابك محمي",
    "language_preference": "لغة التطبيق",
    "select_language": "اختر لغتك المفضلة",

    // ─── Language Selector
    "french": "Français",
    "english": "English",
    "arabic": "العربية",

    // ─── Common UI
    "yes": "نعم",
    "no": "لا",
    "ok": "حسناً",
    "success": "نجاح",
    "error": "خطأ",
    "warning": "تحذير",
    "loading_msg": "جاري التحميل...",
    "processing": "جاري المعالجة...",
    "done": "تم",
    "next": "التالي",
    "previous": "السابق",
    "back": "رجوع",
    "close": "إغلاق",
    "confirm": "تأكيد",
    "are_you_sure": "هل أنت متأكد؟",
  },
};

/**
 * Get translation for a key in a specific language
 * @param key - Translation key (e.g., "dashboard", "status_completed")
 * @param language - Target language ("fr", "en", "ar")
 * @returns Translated string, or the key itself if not found
 */
export function t(key: string, language: Language): string {
  if (!language || !translations[language]) {
    return key;
  }
  return translations[language][key] || key;
}

/**
 * Get all translation keys available
 * @returns Array of all translation keys
 */
export function getTranslationKeys(): string[] {
  return Object.keys(translations.fr); // All languages have same keys
}
