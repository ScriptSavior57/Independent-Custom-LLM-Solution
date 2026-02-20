/**
 * Admin role permissions for Milestone 4.
 * super_admin: full access
 * support: users (view, block), no financial/settings
 * finance: users (view), subscriptions, invoices, revenue, no system settings
 */

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  SUPPORT: 'support',
  FINANCE: 'finance'
};

const PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: [
    'users:read', 'users:write', 'users:block', 'users:bulk',
    'subscriptions:read', 'subscriptions:write',
    'invoices:read', 'invoices:write', 'invoices:refund',
    'payments:read', 'payments:refund',
    'settings:read', 'settings:write',
    'analytics:read', 'activity_log:read'
  ],
  [ROLES.SUPPORT]: [
    'users:read', 'users:block',
    'subscriptions:read',
    'invoices:read', 'payments:read',
    'activity_log:read'
  ],
  [ROLES.FINANCE]: [
    'users:read',
    'subscriptions:read', 'subscriptions:write',
    'invoices:read', 'invoices:write', 'invoices:refund',
    'payments:read', 'payments:refund',
    'analytics:read', 'activity_log:read'
  ]
};

/**
 * Get effective admin role: user.adminRole or 'super_admin' when isAdmin and no role set.
 */
export function getAdminRole(user) {
  if (!user?.isAdmin) return null;
  return user.adminRole || ROLES.SUPER_ADMIN;
}

/**
 * Check if admin user has a permission.
 */
export function hasPermission(user, permission) {
  const role = getAdminRole(user);
  if (!role) return false;
  const allowed = PERMISSIONS[role];
  return Array.isArray(allowed) && allowed.includes(permission);
}

/**
 * Express middleware: require specific permission.
 * Use after authenticate + requireAdmin.
 */
export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'No autenticado' });
    }
    if (!hasPermission(req.user, permission)) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permiso para esta acción'
      });
    }
    next();
  };
}
