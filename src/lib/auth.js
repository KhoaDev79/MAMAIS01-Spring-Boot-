import jwt from 'jsonwebtoken';

/**
 * Generate JWT access token
 * @param {string} id - User MongoDB ObjectId
 * @returns {string} JWT token
 */
export const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

/**
 * Decode JWT access token
 * @param {string} token 
 * @returns {Object} decoded payload
 */
export const decodeToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return null;
  }
};
