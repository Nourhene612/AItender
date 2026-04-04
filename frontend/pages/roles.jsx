// =============================================================================
// 📄 pages/roles.jsx — ROLE & ACCESS CONTROL MANAGEMENT
// =============================================================================
//
// 🎯 PURPOSE :
// Administrator interface for managing tenant roles, permissions assignment,
// and permission policies across the organization.
//
// =============================================================================

import Head from "next/head";
import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { getPageNamespaces } from "../lib/i18n-namespaces";
import { withAuth } from "../lib/withAuth";
import { getRoles, updateRole, createRole } from "../lib/api";
import toast from "react-hot-toast";

// Composants
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import { Card, Button, Badge, Table } from "../components/UI";

// Icônes
import {
  Shield,
  Plus,
  Edit2,
  Loader,
  AlertCircle,
  Lock,
  CheckCircle,
} from "lucide-react";

// ========================================
// 🧩 COMPOSANT PRINCIPAL
// ========================================

function RolesPage() {
  // ========================================
  // 📊 STATE
  // ========================================
  
  const { user } = useAuth();
  const { t } = useTranslation(['roles', 'common']);
  
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ========================================
  // 🎯 EFFETS
  // ========================================
  
  useEffect(() => {
    loadRoles();
  }, []);

  // ========================================
  // 🔧 FONCTIONS
  // ========================================

  /**
   * Charger la liste des rôles
   */
  async function loadRoles() {
    try {
      setLoading(true);
      setError(null);
      
      const data = await getRoles();
      setRoles(Array.isArray(data) ? data : data.items || []);
      
    } catch (err) {
      const errorMessage = err?.response?.data?.detail || t("roles:loading_error");
      setError(errorMessage);
      toast.error(errorMessage);
      
    } finally {
      setLoading(false);
    }
  }

  /**
   * Formater les permissions pour l'affichage
   * Transforme un objet en liste de badges
   * 
   * @param {Object} permissions - Objet des permissions
   * @returns {Array} - Liste des permissions sous forme de texte
   */
  function formatPermissions(permissions) {
    if (!permissions || typeof permissions !== "object") {
      return [];
    }
    
    // Convertir l'objet en tableau [clé, valeur]
    return Object.entries(permissions)
      .filter(([_, value]) => value === true) // Garder seulement les permissions activées
      .map(([key]) => key);
  }

  // ========================================
  // 🏗️ CONFIGURATION DE LA TABLE
  // ========================================
  
  const columns = [
    {
      key: "name",
      label: "Rôle",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0">
            <Shield className="w-5 h-5 text-brand-gold" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-brand-dark">
              {row.name}
            </p>
            {row.description && (
              <p className="text-xs text-brand-gray">
                {row.description}
              </p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "type",
      label: t("roles:columns.type"),
      render: (row) => (
        <Badge variant={row.is_system ? "info" : "default"}>
          {row.is_system ? (
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3" />
              {t("roles:types.system")}
            </span>
          ) : (
            t("roles:types.custom")
          )}
        </Badge>
      ),
    },
    {
      key: "permissions",
      label: "Permissions",
      render: (row) => {
        const perms = formatPermissions(row.permissions);
        
        if (perms.length === 0) {
          return (
            <span className="text-xs text-brand-gray">Aucune permission</span>
          );
        }
        
        return (
          <div className="flex flex-wrap gap-1">
            {/* Afficher les 3 premières permissions */}
            {perms.slice(0, 3).map((perm) => (
              <Badge key={perm} variant="success" size="sm">
                <CheckCircle className="w-3 h-3 me-1" />
                {perm}
              </Badge>
            ))}
            
            {/* Afficher "+X more" s'il y en a plus */}
            {perms.length > 3 && (
              <Badge variant="default" size="sm">
                +{perms.length - 3} autres
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="flex items-center gap-2">
          {!row.is_system ? (
            // Les rôles personnalisés peuvent être modifiés
            <button
              onClick={() => toast.info("Fonctionnalité d'édition à venir")}
              className="p-2 hover:bg-brand-light rounded-lg transition-colors group"
              title="Modifier"
            >
              <Edit2 className="w-4 h-4 text-brand-gray group-hover:text-brand-gold transition-colors" />
            </button>
          ) : (
            // Les rôles système sont en lecture seule
            <span className="text-xs text-brand-gray px-2 py-1">
              Lecture seule
            </span>
          )}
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
        <title>Rôles & Permissions — TenderAI</title>
        <meta name="description" content="Gérez les rôles et permissions" />
      </Head>

      <div className="container-main">
        <Sidebar />

        <main className="flex-1 flex flex-col">
          <Header />

          <div className="flex-1 overflow-y-auto p-6 md:p-8">
            
            {/* ========================================
                EN-TÊTE
                ======================================== */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
              <div>
                <h1 className="section-title">Rôles & Permissions</h1>
                <p className="section-description">
                  Configurez le contrôle d'accès pour votre organisation
                </p>
              </div>
              
              <Button 
                size="lg"
                onClick={() => toast.info("Fonctionnalité à venir")}
              >
                <Plus className="w-4 h-4 me-2" />
                Nouveau rôle
              </Button>
            </div>

            {/* ========================================
                INFO : RÔLES SYSTÈME
                ======================================== */}
            <Card className="mb-6 bg-blue-50 border-blue-200">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-blue-900">
                    À propos des rôles système
                  </p>
                  <p className="text-sm text-blue-700 mt-1">
                    Les rôles système (Admin, Analyst, Viewer) sont prédéfinis et ne peuvent pas être modifiés. 
                    Vous pouvez créer des rôles personnalisés avec des permissions spécifiques.
                  </p>
                </div>
              </div>
            </Card>

            {/* ========================================
                TABLEAU DES RÔLES
                ======================================== */}
            <Card>
              <Table
                columns={columns}
                data={roles}
                loading={loading}
                error={error}
                emptyMessage="Aucun rôle trouvé"
              />
            </Card>

            {/* ========================================
                LÉGENDE DES PERMISSIONS
                ======================================== */}
            {!loading && roles.length > 0 && (
              <Card className="mt-6">
                <h3 className="text-sm font-semibold text-brand-dark mb-3 uppercase tracking-wide">
                  Légende des permissions
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="text-brand-gray">
                      <span className="font-medium text-brand-dark">can_read</span> : 
                      Lecture des documents
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="text-brand-gray">
                      <span className="font-medium text-brand-dark">can_write</span> : 
                      Création et modification
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="text-brand-gray">
                      <span className="font-medium text-brand-dark">can_delete</span> : 
                      Suppression
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="text-brand-gray">
                      <span className="font-medium text-brand-dark">can_manage_users</span> : 
                      Gestion des utilisateurs
                    </span>
                  </div>
                </div>
              </Card>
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
      getPageNamespaces('roles', 'users')
    )),
  },
});

// ========================================
// 🔒 PROTECTION DE LA ROUTE
// ========================================
export default withAuth(RolesPage);

// =============================================================================
// 📝 NOTES PÉDAGOGIQUES
// =============================================================================
//
// 1. **Object.entries()** :
//    - Convertit un objet en tableau [clé, valeur]
//    - Exemple : { a: 1, b: 2 } → [["a", 1], ["b", 2]]
//    - Utile pour itérer sur les propriétés d'un objet
//
// 2. **filter() et map()** :
//    - filter() : garde seulement les éléments qui correspondent à une condition
//    - map() : transforme chaque élément du tableau
//    - On peut les chaîner : array.filter(...).map(...)
//
// 3. **Slice pour limiter l'affichage** :
//    - array.slice(0, 3) : prend les 3 premiers éléments
//    - Évite de surcharger l'interface si trop de données
//
// 4. **Badges informatifs** :
//    - Utiliser différentes couleurs selon le type d'information
//    - success (vert), info (bleu), warning (orange), error (rouge)
//
// 5. **Read-only vs Editable** :
//    - Les rôles système (is_system: true) ne sont pas modifiables
//    - Afficher "Lecture seule" pour informer l'utilisateur
//    - Les rôles custom peuvent être édités
//
// =============================================================================