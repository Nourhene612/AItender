'use client'

import { useAuth } from '@/context/AuthContext'
import {
  hasPermission,
  hasRole,
  canAccess as canAccessModule,
  ROLES,
} from '@/lib/permissions'

/**
 * Custom hook to access permission-checking functions bound to the current user's role
 */
export function usePermissions() {
  const { user } = useAuth()
  
  // Extract role string - handle both string and object formats
  const roleValue = user?.role
  const roleString = typeof roleValue === 'string' ? roleValue : (typeof roleValue === 'object' && roleValue?.name ? roleValue.name : null)

  return {
    /**
     * Check if user has a specific permission
     */
    can: (permission: string): boolean => hasPermission(roleString, permission as any),

    /**
     * Check if user can access a module (has read permission on module)
     */
    canAccess: (module: string): boolean => canAccessModule(roleString, module),

    /**
     * Check if user meets minimum role hierarchy level
     */
    hasRole: (requiredRole: string): boolean => hasRole(roleString, requiredRole as any),

    /**
     * True if user has admin or superadmin role
     */
    isAdmin: hasRole(roleString, ROLES.ADMIN),

    /**
     * True if user is superadmin
     */
    isSuperAdmin: roleString === ROLES.SUPERADMIN,

    /**
     * The current user's role
     */
    role: roleString,
  }
}
