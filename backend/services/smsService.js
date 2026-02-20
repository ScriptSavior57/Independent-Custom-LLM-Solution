import twilio from 'twilio';
import { logger } from '../utils/logger.js';

// Lazy initialization of Twilio client
let twilioClient = null;

const getTwilioClient = () => {
  if (!twilioClient) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    
    // Only initialize if credentials are provided
    if (accountSid && authToken) {
      twilioClient = twilio(accountSid, authToken);
    }
  }
  return twilioClient;
};

export const sendVerificationCode = async (phoneNumber) => {
  try {
    // Generate 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    
    const client = getTwilioClient();
    
    // If Twilio is not configured, use development mode
    if (!client || !process.env.TWILIO_PHONE_NUMBER) {
      logger.warn(`Twilio not configured. Development mode: Using code ${code} for ${phoneNumber}`);
      return {
        success: true,
        code,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
      };
    }
    
    // Send SMS via Twilio
    const message = await client.messages.create({
      body: `Tu código de verificación es: ${code}. Válido por 10 minutos.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phoneNumber
    });

    logger.info(`SMS sent to ${phoneNumber}, SID: ${message.sid}`);
    
    return {
      success: true,
      code,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
    };
  } catch (error) {
    logger.error('Error sending SMS:', error);
    
    // In development or if Twilio fails, return code anyway for testing
    if (process.env.NODE_ENV === 'development' || !getTwilioClient()) {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      logger.warn(`Development mode: Using code ${code} for ${phoneNumber}`);
      return {
        success: true,
        code,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000)
      };
    }
    
    throw new Error('Error al enviar código de verificación');
  }
};

export const verifyCode = (userCode, storedCode, expiresAt) => {
  if (!storedCode || !expiresAt) {
    return false;
  }
  
  if (new Date() > new Date(expiresAt)) {
    return false;
  }
  
  return userCode === storedCode;
};
