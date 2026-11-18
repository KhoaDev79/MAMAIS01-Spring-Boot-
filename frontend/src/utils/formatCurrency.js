/**
 * Format number to Vietnamese currency (VNĐ)
 * @param {number} amount
 * @returns {string} e.g. "199.000 VND" (khoảng trắng không ngắt dòng → "VND" không bị rớt xuống dòng riêng)
 */
export const formatVND = (amount) => {
  if (typeof amount !== 'number' || isNaN(amount)) return '0\u00A0VND';
  return `${amount.toLocaleString('vi-VN')}\u00A0VND`;
};

/**
 * Format ISO date string to Vietnamese locale
 * @param {string|Date} date
 * @returns {string} e.g. "30/06/2025, 17:35"
 */
export const formatDate = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Format date only (no time)
 */
export const formatDateOnly = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

/**
 * Calculate discount percent
 */
export const calcDiscount = (price, originalPrice) => {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
};
