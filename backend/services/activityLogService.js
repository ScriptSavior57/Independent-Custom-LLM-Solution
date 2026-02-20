import { ActivityLog } from '../models/ActivityLog.js';

/**
 * Log an admin action for audit trail.
 */
export async function logActivity(userId, action, resource = null, resourceId = null, details = null, ipAddress = null) {
  try {
    await ActivityLog.create({
      userId,
      action,
      resource: resource || null,
      resourceId: resourceId || null,
      details: details || null,
      ipAddress: ipAddress || null
    });
  } catch (err) {
    // Don't fail the request if logging fails
    console.error('activityLogService.logActivity error:', err);
  }
}
