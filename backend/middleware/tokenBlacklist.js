import jwt from 'jsonwebtoken';

// In-memory token blacklist. For production with multiple instances, set REDIS_URL
// and use a Redis-backed implementation (same addToBlacklist/isBlacklisted interface).
const blacklistedTokens = new Set();

export const addToBlacklist = (token) => {
  try {
    jwt.decode(token);
    // In production with Redis, set TTL from decoded.exp
  } catch (e) { /* ignore */ }
  blacklistedTokens.add(token);
};

export const isBlacklisted = (token) => {
  return blacklistedTokens.has(token);
};

export const removeFromBlacklist = (token) => {
  blacklistedTokens.delete(token);
};

// Cleanup expired tokens periodically (optional)
export const cleanupBlacklist = () => {
  // In production, Redis handles TTL automatically
  // This is a placeholder for in-memory cleanup
  setInterval(() => {
    // Could implement cleanup logic here if needed
  }, 60 * 60 * 1000); // Run every hour
};
