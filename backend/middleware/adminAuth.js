import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { isBlacklisted } from './tokenBlacklist.js';

/**
 * Authenticate via Bearer JWT (same as main auth).
 * Use for admin routes that can be reached after either:
 * - User login (phone) with isAdmin, or
 * - Admin login (email/password).
 */
export const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ success: false, message: 'Token de autenticación requerido' });
    }
    if (isBlacklisted(token)) {
      return res.status(401).json({ success: false, message: 'Token inválido o expirado' });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(decoded.userId);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Usuario no válido o inactivo' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Token inválido o expirado' });
  }
};

/**
 * Require admin: user must have isAdmin true.
 * Compatible with both phone-verified admins and email/password admin accounts.
 */
export const requireAdmin = async (req, res, next) => {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado. Se requieren permisos de administrador.'
    });
  }
  next();
};
