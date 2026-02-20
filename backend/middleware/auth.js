import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { isBlacklisted } from './tokenBlacklist.js';
import { generateToken } from '../services/authService.js';

// Test phone number bypass (development only)
const TEST_PHONE_BYPASS = '+12293048086';

export const authenticate = async (req, res, next) => {
  try {
    // Test phone bypass - check if phone number is in headers or query
    const testPhone = req.headers['x-test-phone'] || req.query.testPhone;
    if (testPhone === TEST_PHONE_BYPASS) {
      let user = await User.findOne({ phoneNumber: TEST_PHONE_BYPASS });
      if (!user) {
        user = await User.create({
          phoneNumber: TEST_PHONE_BYPASS,
          phoneVerified: true,
          isActive: true
        });
      }
      req.user = user;
      return next();
    }
    
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'Token de autenticación requerido' 
      });
    }

    // Check if token is blacklisted
    if (isBlacklisted(token)) {
      return res.status(401).json({ 
        success: false, 
        message: 'Token inválido o expirado' 
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.isActive) {
      return res.status(401).json({ 
        success: false, 
        message: 'Usuario no válido o inactivo' 
      });
    }

    // Test phone bypass - if user has test phone, allow access
    if (user.phoneNumber === TEST_PHONE_BYPASS) {
      req.user = user;
      return next();
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ 
      success: false, 
      message: 'Token inválido o expirado' 
    });
  }
};

export const requireAdmin = async (req, res, next) => {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ 
      success: false, 
      message: 'Acceso denegado. Se requieren permisos de administrador.' 
    });
  }
  next();
};
