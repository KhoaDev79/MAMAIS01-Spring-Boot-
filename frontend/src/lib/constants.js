// Payment methods
export const PAYMENT_METHODS = [
  { value: 'cod', label: 'Thanh toán khi nhận hàng (COD)', icon: '💵' },
  { value: 'bank_transfer', label: 'Chuyển khoản ngân hàng', icon: '🏦' },
];

// Product categories
export const CATEGORIES = [
  { value: 'ao', label: 'Áo' },
  { value: 'quan', label: 'Quần' },
  { value: 'vay', label: 'Váy' },
  { value: 'dam', label: 'Đầm' },
  { value: 'ao-khoac', label: 'Áo khoác' },
  { value: 'phu-kien', label: 'Phụ kiện' },
];

// Gender filter
export const GENDERS = [
  { value: 'nam', label: 'Nam' },
  { value: 'nu', label: 'Nữ' },
  { value: 'unisex', label: 'Unisex' },
];

// Available sizes
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

// Sort options for shop page
export const SORT_OPTIONS = [
  { value: 'createdAt-desc', label: 'Mới nhất' },
  { value: 'createdAt-asc', label: 'Cũ nhất' },
  { value: 'price-asc', label: 'Giá tăng dần' },
  { value: 'price-desc', label: 'Giá giảm dần' },
  { value: 'sold-desc', label: 'Bán chạy nhất' },
  { value: 'rating-desc', label: 'Đánh giá cao nhất' },
];

// Order status colors & labels
export const ORDER_STATUS = {
  pending: { label: 'Chờ xác nhận', color: 'text-yellow-400 bg-yellow-400/10', dot: 'bg-yellow-400' },
  confirmed: { label: 'Đã xác nhận', color: 'text-blue-400 bg-blue-400/10', dot: 'bg-blue-400' },
  shipping: { label: 'Đang giao', color: 'text-orange-400 bg-orange-400/10', dot: 'bg-orange-400' },
  completed: { label: 'Hoàn thành', color: 'text-green-400 bg-green-400/10', dot: 'bg-green-400' },
  cancelled: { label: 'Đã hủy', color: 'text-red-400 bg-red-400/10', dot: 'bg-red-400' },
};

// Payment status
export const PAYMENT_STATUS = {
  pending: { label: 'Chưa thanh toán', color: 'text-yellow-400' },
  paid: { label: 'Đã thanh toán', color: 'text-green-400' },
  failed: { label: 'Thanh toán lỗi', color: 'text-red-400' },
  refunded: { label: 'Đã hoàn tiền', color: 'text-blue-400' },
};

// Shipping logic
export const FREE_SHIPPING_THRESHOLD = 500000;
export const SHIPPING_FEE = 30000;

// Coupon types
export const COUPON_TYPES = [
  { value: 'percent', label: 'Phần trăm (%)' },
  { value: 'fixed', label: 'Số tiền cố định (đ)' },
];

// API base URL
export const API_URL = '/api';
