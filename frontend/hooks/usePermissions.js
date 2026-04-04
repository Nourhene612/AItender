import { useContext } from 'react'
import { AuthContext } from '@/context/AuthContext'
import {
  hasPermission,
  hasRole,
  canAccess as canAccessModule,
  ROLES,
} from '@/lib/permissions'

/**
 * Custom hook to access permission-checking functions bound to the current user's role
 *
 * @returns {Object} Permission checking utilities pre-bound to the current user
 * @returns {Function} can - Check if user has a specific permission (e.g., 'documents:delete')
 * @returns {Function} canAccess - Check if user can access a module (has read permission)
 * @returns {Function} hasRole - Check if user meets minimum role hierarchy level
 * @returns {boolean} isAdmin - True if user is admin or superadmin
 * @returns {boolean} isSuperAdmin - True if user is superadmin
 * @returns {string} role - The current user's role
 *
 * @example
 * const { can, canAccess, isAdmin } = usePermissions()
 *
 * if (!can('documents:delete')) return <DisabledButton />
 * if (!canAccess('admin')) return <Navigate to="/403" />
 * if (isAdmin) return <AdminPanel />
 */
export function usePermissions() {
  const { user } = useContext(AuthContext)
  const role = user?.role

  return {
    /**
     * Check if user has a specific permission
     * @param {string} permission - The permission to check (e.g., 'documents:read')
     * @returns {boolean}
     */
    can: (permission) => hasPermission(role, permission),

    /**
     * Check if user can access a module (has read permission on module)
     * @param {string} module - The module name (documents|users|tenants|reports|audit|admin)
     * @returns {boolean}
     */
    canAccess: (module) => canAccessModule(role, module),

    /**
     * Check if user meets minimum role hierarchy level
     * @param {string} requiredRole - The minimum required role
     * @returns {boolean}
     */
    hasRole: (requiredRole) => hasRole(role, requiredRole),

    /**
     * True if user has admin or superadmin role
     * @type {boolean}
     */
    isAdmin: hasRole(role, ROLES.ADMIN),

    /**
     * True if user is superadmin
     * @type {boolean}
     */
    isSuperAdmin: role === ROLES.SUPERADMIN,

    /**
     * The current user's role
     * @type {string}
     */
    role,
  }
}
