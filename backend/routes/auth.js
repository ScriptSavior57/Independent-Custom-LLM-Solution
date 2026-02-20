import express from 'express';
import { body, validationResult } from 'express-validator';
import { authLimiter, verificationLimiter } from '../middleware/rateLimit.js';
import { registerUser, verifyPhone, loginUser, refreshAccessToken } from '../services/authService.js';
import { loginAdmin } from '../services/adminAuthService.js';
import { authenticate } from '../middleware/auth.js';
import { addToBlacklist } from '../middleware/tokenBlacklist.js';
import { User } from '../models/User.js';

const router = express.Router();

// Register/Send verification code
router.post('/register',
  authLimiter,
  [
    body('phoneNumber')
      .notEmpty().withMessage('Número de teléfono requerido')
      .isMobilePhone().withMessage('Número de teléfono inválido')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { phoneNumber } = req.body;
      const ipAddress = req.ip || req.connection.remoteAddress;
      
      const result = await registerUser(phoneNumber, ipAddress);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Verify phone code
router.post('/verify',
  verificationLimiter,
  [
    body('phoneNumber')
      .notEmpty().withMessage('Número de teléfono requerido'),
    body('code')
      .notEmpty().withMessage('Código requerido')
      .isLength({ min: 6, max: 6 }).withMessage('Código debe tener 6 dígitos')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { phoneNumber, code } = req.body;
      const result = await verifyPhone(phoneNumber, code);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Login/Send verification code
router.post('/login',
  authLimiter,
  [
    body('phoneNumber')
      .notEmpty().withMessage('Número de teléfono requerido')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { phoneNumber } = req.body;
      const result = await loginUser(phoneNumber);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Admin login (email + password)
router.post('/admin-login',
  authLimiter,
  [
    body('email').notEmpty().withMessage('Email requerido').isEmail().withMessage('Email inválido'),
    body('password').notEmpty().withMessage('Contraseña requerida')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const ipAddress = req.ip || req.connection?.remoteAddress;
      const result = await loginAdmin(req.body.email, req.body.password, ipAddress);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Refresh access token
router.post('/refresh',
  [
    body('refreshToken')
      .notEmpty().withMessage('Refresh token requerido')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { refreshToken } = req.body;
      const result = await refreshAccessToken(refreshToken);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Logout
router.post('/logout', authenticate, async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
      addToBlacklist(token);
    }
    
    res.json({
      success: true,
      message: 'Sesión cerrada exitosamente'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al cerrar sesión'
    });
  }
});

// Get current user
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select('phoneNumber phoneVerified freeTrialUsed freeTrialMessagesUsed isAdmin adminEmail adminRole');
    
    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error al obtener información del usuario'
    });
  }
});

export default router;
