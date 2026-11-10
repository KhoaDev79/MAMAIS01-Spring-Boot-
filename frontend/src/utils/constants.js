// Payment methods
export const PAYMENT_METHODS = [
  { value: 'cod', label: 'Thanh toán khi nhận hàng (COD)', icon: '💵' },
  { value: 'bank_transfer', label: 'Chuyển khoản ngân hàng', icon: '🏦' },
];

export const CATEGORIES = [
  { value: 'TEES', label: 'TEES' },
  { value: 'SHORTS', label: 'SHORTS' },
  { value: 'SHIRTS', label: 'SHIRTS' },
  { value: 'PANTS', label: 'PANTS' },
  { value: 'HOODIES', label: 'HOODIES' },
  { value: 'SWEATERS', label: 'SWEATERS' },
  { value: 'OUTERWEAR', label: 'OUTERWEAR' },
  { value: 'ACCESSORIES', label: 'ACCESSORIES' },
];

// Gender filter
export const GENDERS = [
  { value: 'nam', label: 'Men' },
  { value: 'nu', label: 'Women' },
  { value: 'unisex', label: 'Unisex' },
];

// Available conditions
export const CONDITIONS = [
  { value: '', label: 'Không chọn (Ẩn)' },
  { value: 'New 100% (còn nguyên tag)', label: 'Brand New (With Tags)' },
  { value: 'like new 99% (mặc lướt, như mới)', label: 'Like New (99%)' },
  { value: 'độ mới>90% (đồ dùng ít, còn rất tốt)', label: 'Excellent Condition (>90%)' },
  { value: 'Hàng pick store (new)', label: 'Store Picked (New)' },
];

// Available sizes
export const SIZES = ['XS', 'S', 'M', 'L', 'XL'];

// Availability
export const AVAILABILITY = [
  { value: 'in-stock', label: 'In Stock' },
  { value: 'out-of-stock', label: 'Sold Out' },
];

// Sort options for shop page
export const SORT_OPTIONS = [
  { value: 'position-asc', label: 'Default Sorting' },
  { value: 'createdAt-desc', label: 'Latest Arrivals' },
  { value: 'createdAt-asc', label: 'Oldest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'sold-desc', label: 'Best Sellers' },
  { value: 'rating-desc', label: 'Highest Rated' },
];

// Order status colors & labels
export const ORDER_STATUS = {
  pending: { label: 'Pending', color: 'text-yellow-400 bg-yellow-400/10', dot: 'bg-yellow-400' },
  confirmed: { label: 'Confirmed', color: 'text-blue-400 bg-blue-400/10', dot: 'bg-blue-400' },
  shipping: { label: 'Shipping', color: 'text-orange-400 bg-orange-400/10', dot: 'bg-orange-400' },
  completed: { label: 'Completed', color: 'text-green-400 bg-green-400/10', dot: 'bg-green-400' },
  cancelled: { label: 'Cancelled', color: 'text-red-400 bg-red-400/10', dot: 'bg-red-400' },
};

// Payment status
export const PAYMENT_STATUS = {
  pending: { label: 'Pending', color: 'text-yellow-400' },
  paid: { label: 'Paid', color: 'text-green-400' },
  failed: { label: 'Failed', color: 'text-red-400' },
  refunded: { label: 'Refunded', color: 'text-blue-400' },
};

// Shipping logic
export const FREE_SHIPPING_THRESHOLD = 500000;
export const SHIPPING_FEE = 30000;

// Coupon types
export const COUPON_TYPES = [
  { value: 'percent', label: 'Percentage (%)' },
  { value: 'fixed', label: 'Fixed Amount' },
];

// API base URL
export const API_URL = '/api';
