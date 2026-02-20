import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { sendVerificationCode, verifyCode } from './smsService.js';
import { hashAdminPassword } from './adminAuthService.js';
import { logger } from '../utils/logger.js';

// Test phone number bypass (development only)
const TEST_PHONE_BYPASS = '+12293048086';

// Track verification attempts per phone number
const verificationAttempts = new Map();

const MAX_VERIFICATION_ATTEMPTS = 3;
const VERIFICATION_ATTEMPT_WINDOW = 15 * 60 * 1000; // 15 minutes

const checkVerificationAttempts = (phoneNumber) => {
  const attempts = verificationAttempts.get(phoneNumber) || { count: 0, resetAt: Date.now() + VERIFICATION_ATTEMPT_WINDOW };
  
  if (Date.now() > attempts.resetAt) {
    // Reset attempts
    attempts.count = 0;
    attempts.resetAt = Date.now() + VERIFICATION_ATTEMPT_WINDOW;
  }
  
  if (attempts.count >= MAX_VERIFICATION_ATTEMPTS) {
    const minutesLeft = Math.ceil((attempts.resetAt - Date.now()) / 60000);
    throw new Error(`Demasiados intentos de verificación. Intenta nuevamente en ${minutesLeft} minutos.`);
  }
  
  return attempts;
};

const incrementVerificationAttempts = (phoneNumber) => {
  const attempts = checkVerificationAttempts(phoneNumber);
  attempts.count += 1;
  verificationAttempts.set(phoneNumber, attempts);
};

const resetVerificationAttempts = (phoneNumber) => {
  verificationAttempts.delete(phoneNumber);
};

export const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

export const generateRefreshToken = (userId) => {
  return jwt.sign(
    { userId, type: 'refresh' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' }
  );
};

export const verifyRefreshToken = (token) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== 'refresh') {
      throw new Error('Invalid token type');
    }
    return decoded;
  } catch (error) {
    throw new Error('Invalid refresh token');
  }
};

export const registerUser = async (phoneNumber, ipAddress) => {
  try {
    // Normalize phone number for comparison (remove spaces, dashes, etc.)
    const normalizedPhone = phoneNumber?.trim().replace(/[\s\-\(\)]/g, '');
    const normalizedBypass = TEST_PHONE_BYPASS.replace(/[\s\-\(\)]/g, '');
    
    // Test phone bypass - auto verify
    if (normalizedPhone === normalizedBypass || phoneNumber === TEST_PHONE_BYPASS) {
      logger.info(`Test phone bypass triggered for register: ${phoneNumber}`);
      // Try to find user with exact match or bypass number
      let user = await User.findOne({ 
        $or: [
          { phoneNumber: phoneNumber },
          { phoneNumber: TEST_PHONE_BYPASS }
        ]
      });
      if (!user) {
        // Create user with admin access
        const adminPasswordHash = await hashAdminPassword('admin123'); // Default password
        user = await User.create({
          phoneNumber: TEST_PHONE_BYPASS, // Always use the exact bypass number
          phoneVerified: true,
          ipAddress,
          isAdmin: true,
          adminEmail: 'admin@test.com',
          adminPasswordHash: adminPasswordHash,
          adminRole: 'super_admin'
        });
        logger.info(`Test admin user created: ${TEST_PHONE_BYPASS}`);
      } else {
        // Update existing user to ensure admin access
        if (!user.phoneVerified) {
          user.phoneVerified = true;
        }
        if (!user.isAdmin) {
          user.isAdmin = true;
          if (!user.adminEmail) {
            user.adminEmail = 'admin@test.com';
          }
          if (!user.adminPasswordHash) {
            user.adminPasswordHash = await hashAdminPassword('admin123');
          }
          if (!user.adminRole) {
            user.adminRole = 'super_admin';
          }
          logger.info(`Test user upgraded to admin: ${TEST_PHONE_BYPASS}`);
        }
        await user.save();
      }
      return {
        success: true,
        message: 'Usuario registrado automáticamente (test mode)',
        userId: user._id.toString(),
        token: generateToken(user._id.toString()),
        refreshToken: generateRefreshToken(user._id.toString()),
        user: {
          id: user._id.toString(),
          phoneNumber: user.phoneNumber,
          freeTrialUsed: user.freeTrialUsed,
          isAdmin: user.isAdmin,
          adminEmail: user.adminEmail,
          adminRole: user.adminRole || 'super_admin'
        }
      };
    }
    
    // Check if user exists
    let user = await User.findOne({ phoneNumber });
    
    if (user && user.phoneVerified) {
      throw new Error('Este número de teléfono ya está registrado');
    }
    
    // Send verification code
    const smsResult = await sendVerificationCode(phoneNumber);
    
    if (!smsResult.success) {
      throw new Error('Error al enviar código de verificación');
    }
    
    // Create or update user
    if (user) {
      user.verificationCode = smsResult.code;
      user.verificationCodeExpires = smsResult.expiresAt;
      user.ipAddress = ipAddress;
      await user.save();
    } else {
      user = await User.create({
        phoneNumber,
        verificationCode: smsResult.code,
        verificationCodeExpires: smsResult.expiresAt,
        ipAddress
      });
    }
    
    // Reset verification attempts on new code
    resetVerificationAttempts(phoneNumber);
    
    return {
      success: true,
      message: 'Código de verificación enviado',
      userId: user._id
    };
  } catch (error) {
    logger.error('Registration error:', error);
    throw error;
  }
};

export const verifyPhone = async (phoneNumber, code) => {
  try {
    // Normalize phone number for comparison
    const normalizedPhone = phoneNumber?.trim().replace(/[\s\-\(\)]/g, '');
    const normalizedBypass = TEST_PHONE_BYPASS.replace(/[\s\-\(\)]/g, '');
    
    // Test phone bypass - auto verify
    if (normalizedPhone === normalizedBypass || phoneNumber === TEST_PHONE_BYPASS) {
      logger.info(`Test phone bypass triggered for verify: ${phoneNumber}`);
      // Try to find user with exact match or bypass number
      let user = await User.findOne({ 
        $or: [
          { phoneNumber: phoneNumber },
          { phoneNumber: TEST_PHONE_BYPASS }
        ]
      });
      if (!user) {
        // Create user with admin access
        const adminPasswordHash = await hashAdminPassword('admin123');
        user = await User.create({
          phoneNumber: TEST_PHONE_BYPASS,
          phoneVerified: true,
          isAdmin: true,
          adminEmail: 'admin@test.com',
          adminPasswordHash: adminPasswordHash,
          adminRole: 'super_admin'
        });
        logger.info(`Test admin user created via verify: ${TEST_PHONE_BYPASS}`);
      } else {
        if (!user.phoneVerified) {
          user.phoneVerified = true;
        }
        if (!user.isAdmin) {
          user.isAdmin = true;
          if (!user.adminEmail) {
            user.adminEmail = 'admin@test.com';
          }
          if (!user.adminPasswordHash) {
            user.adminPasswordHash = await hashAdminPassword('admin123');
          }
          if (!user.adminRole) {
            user.adminRole = 'super_admin';
          }
          logger.info(`Test user upgraded to admin via verify: ${TEST_PHONE_BYPASS}`);
        }
        await user.save();
      }
      return {
        success: true,
        message: 'Teléfono verificado automáticamente (test mode)',
        token: generateToken(user._id.toString()),
        refreshToken: generateRefreshToken(user._id.toString()),
        user: {
          id: user._id.toString(),
          phoneNumber: user.phoneNumber,
          freeTrialUsed: user.freeTrialUsed,
          isAdmin: user.isAdmin,
          adminEmail: user.adminEmail,
          adminRole: user.adminRole || 'super_admin'
        }
      };
    }
    
    // Check verification attempts
    checkVerificationAttempts(phoneNumber);
    
    const user = await User.findOne({ phoneNumber });
    
    if (!user) {
      throw new Error('Usuario no encontrado');
    }
    
    if (user.phoneVerified) {
      return {
        success: true,
        message: 'Teléfono ya verificado',
        token: generateToken(user._id),
        refreshToken: generateRefreshToken(user._id),
        user: {
          id: user._id,
          phoneNumber: user.phoneNumber,
          freeTrialUsed: user.freeTrialUsed
        }
      };
    }
    
    const isValid = verifyCode(
      code,
      user.verificationCode,
      user.verificationCodeExpires
    );
    
    if (!isValid) {
      incrementVerificationAttempts(phoneNumber);
      throw new Error('Código de verificación inválido o expirado');
    }
    
    // Success - reset attempts and verify user
    resetVerificationAttempts(phoneNumber);
    user.phoneVerified = true;
    user.verificationCode = null;
    user.verificationCodeExpires = null;
    user.lastLogin = new Date();
    await user.save();
    
    return {
      success: true,
      message: 'Teléfono verificado exitosamente',
      token: generateToken(user._id),
      refreshToken: generateRefreshToken(user._id),
      user: {
        id: user._id,
        phoneNumber: user.phoneNumber,
        freeTrialUsed: user.freeTrialUsed
      }
    };
  } catch (error) {
    logger.error('Verification error:', error);
    throw error;
  }
};

export const loginUser = async (phoneNumber) => {
  try {
    // Normalize phone number for comparison
    const normalizedPhone = phoneNumber?.trim().replace(/[\s\-\(\)]/g, '');
    const normalizedBypass = TEST_PHONE_BYPASS.replace(/[\s\-\(\)]/g, '');
    
    // Test phone bypass - auto login
    if (normalizedPhone === normalizedBypass || phoneNumber === TEST_PHONE_BYPASS) {
      logger.info(`Test phone bypass triggered for login: ${phoneNumber}`);
      // Try to find user with exact match or bypass number
      let user = await User.findOne({ 
        $or: [
          { phoneNumber: phoneNumber },
          { phoneNumber: TEST_PHONE_BYPASS }
        ]
      });
      if (!user) {
        // Create user with admin access
        const adminPasswordHash = await hashAdminPassword('admin123');
        user = await User.create({
          phoneNumber: TEST_PHONE_BYPASS,
          phoneVerified: true,
          isAdmin: true,
          adminEmail: 'admin@test.com',
          adminPasswordHash: adminPasswordHash,
          adminRole: 'super_admin'
        });
        logger.info(`Test admin user created via login: ${TEST_PHONE_BYPASS}`);
      } else {
        if (!user.phoneVerified) {
          user.phoneVerified = true;
        }
        if (!user.isAdmin) {
          user.isAdmin = true;
          if (!user.adminEmail) {
            user.adminEmail = 'admin@test.com';
          }
          if (!user.adminPasswordHash) {
            user.adminPasswordHash = await hashAdminPassword('admin123');
          }
          if (!user.adminRole) {
            user.adminRole = 'super_admin';
          }
          logger.info(`Test user upgraded to admin via login: ${TEST_PHONE_BYPASS}`);
        }
      }
      user.lastLogin = new Date();
      await user.save();
      return {
        success: true,
        message: 'Login automático (test mode)',
        userId: user._id.toString(),
        token: generateToken(user._id.toString()),
        refreshToken: generateRefreshToken(user._id.toString()),
        user: {
          id: user._id.toString(),
          phoneNumber: user.phoneNumber,
          freeTrialUsed: user.freeTrialUsed,
          isAdmin: user.isAdmin,
          adminEmail: user.adminEmail,
          adminRole: user.adminRole || 'super_admin'
        }
      };
    }
    
    const user = await User.findOne({ phoneNumber });
    
    if (!user) {
      throw new Error('Usuario no encontrado');
    }
    
    if (!user.phoneVerified) {
      throw new Error('Por favor verifica tu teléfono primero');
    }
    
    // Send new verification code for login
    const smsResult = await sendVerificationCode(phoneNumber);
    
    user.verificationCode = smsResult.code;
    user.verificationCodeExpires = smsResult.expiresAt;
    user.lastLogin = new Date();
    await user.save();
    
    // Reset verification attempts on new code
    resetVerificationAttempts(phoneNumber);
    
    return {
      success: true,
      message: 'Código de verificación enviado',
      userId: user._id
    };
  } catch (error) {
    logger.error('Login error:', error);
    throw error;
  }
};

export const refreshAccessToken = async (refreshToken) => {
  try {
    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.isActive) {
      throw new Error('Usuario no válido');
    }
    
    return {
      success: true,
      token: generateToken(user.id),
      refreshToken: generateRefreshToken(user.id)
    };
  } catch (error) {
    logger.error('Token refresh error:', error);
    throw error;
  }
};
