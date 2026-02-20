import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { generateToken, generateRefreshToken } from './authService.js';
import { logActivity } from './activityLogService.js';
import { logger } from '../utils/logger.js';

const SALT_ROUNDS = 10;

/**
 * Login admin with email + password.
 * User must have isAdmin true and adminEmail/adminPasswordHash set.
 */
export async function loginAdmin(email, password, ipAddress = null) {
  const user = await User.findOne({
    adminEmail: email?.trim().toLowerCase(),
    isAdmin: true
  });
  if (!user || !user.adminPasswordHash) {
    throw new Error('Credenciales inválidas');
  }
  const valid = await bcrypt.compare(password, user.adminPasswordHash);
  if (!valid) {
    await logActivity(user._id, 'admin_login_failed', 'auth', null, { reason: 'invalid_password' }, ipAddress);
    throw new Error('Credenciales inválidas');
  }
  if (!user.isActive) {
    throw new Error('Cuenta desactivada');
  }
  user.lastLogin = new Date();
  await user.save();
  await logActivity(user._id, 'admin_login', 'auth', null, null, ipAddress);

  return {
    success: true,
    message: 'Sesión iniciada',
    token: generateToken(user._id),
    refreshToken: generateRefreshToken(user._id),
    user: {
      id: user._id,
      phoneNumber: user.phoneNumber,
      freeTrialUsed: user.freeTrialUsed,
      isAdmin: true,
      adminEmail: user.adminEmail,
      adminRole: user.adminRole || 'super_admin'
    }
  };
}

/**
 * Hash password for storing (e.g. when creating/updating admin user).
 */
export async function hashAdminPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}
