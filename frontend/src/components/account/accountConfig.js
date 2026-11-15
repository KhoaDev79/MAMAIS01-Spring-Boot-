import { UserRound, Package, MapPin, Gift, LockKeyhole, Mail } from 'lucide-react';

/** Các mục menu trang tài khoản (thứ tự hiển thị). Không có "Đánh giá đơn hàng" (shop không làm đánh giá — P1). */
export const ACCOUNT_MENU = [
  { href: '/account/profile', label: 'Thông tin tài khoản', icon: UserRound },
  { href: '/account/orders', label: 'Lịch sử đơn hàng', icon: Package },
  { href: '/account/addresses', label: 'Địa chỉ đã lưu', icon: MapPin },
  { href: '/account/membership', label: 'Khách hàng thân thiết', icon: Gift },
  { href: '/account/security', label: 'Đổi mật khẩu', icon: LockKeyhole },
  { href: '/account/contact', label: 'Liên hệ shop', icon: Mail },
];

/** Tab trạng thái đơn. `count: false` → không hiện số (tab "Đã hủy" tránh gây cảm giác tiêu cực). */
export const ORDER_TABS = [
  { value: '', label: 'Tất cả', count: false },
  { value: 'pending', label: 'Chờ xác nhận', count: true },
  { value: 'confirmed', label: 'Đã xác nhận', count: true },
  { value: 'shipping', label: 'Đang giao', count: true },
  { value: 'completed', label: 'Hoàn thành', count: true },
  { value: 'cancelled', label: 'Đã hủy', count: false },
];

export const STATUS_META = {
  pending: { label: 'Chờ xác nhận', dot: '#D97706', bg: '#FEF6E7', text: '#92400E' },
  confirmed: { label: 'Đã xác nhận', dot: '#2563EB', bg: '#EEF3FE', text: '#1E40AF' },
  shipping: { label: 'Đang giao', dot: '#7C3AED', bg: '#F3EEFE', text: '#5B21B6' },
  completed: { label: 'Hoàn thành', dot: '#16A34A', bg: '#ECF8F0', text: '#166534' },
  cancelled: { label: 'Đã hủy', dot: '#DC2626', bg: '#FDEEEE', text: '#991B1B' },
};

export const PAYMENT_LABEL = {
  cod: 'COD',
  bank_transfer: 'Chuyển khoản',
};

export const PAYMENT_STATUS_LABEL = {
  pending: 'Chưa thanh toán',
  paid: 'Đã thanh toán',
  failed: 'Thanh toán lỗi',
  refunded: 'Đã hoàn tiền',
};

export const CANCEL_REASONS = [
  'Muốn đổi size / sản phẩm khác',
  'Muốn đổi địa chỉ giao hàng',
  'Đặt nhầm / đặt trùng đơn',
  'Tìm được giá tốt hơn',
  'Không còn nhu cầu',
];

/** Mã đơn dễ đọc: `DH…` nếu có, đơn cũ → `#` + 8 ký tự cuối của id. */
export const orderCode = (order) => order?.orderNumber || `#${String(order?._id || '').slice(-8).toUpperCase()}`;

/**
 * Điểm nhấn từng hạng trên thẻ đen. Khóa theo `code` của hạng (admin chỉ đổi tên / mốc / %, không đổi mã).
 * `null` = chưa có hạng.
 */
export const TIER_STYLE = {
  none: { accent: '#FFFFFF', ring: 'rgba(255,255,255,0.55)', bar: '#FFFFFF', label: 'MEMBER' },
  BRONZE: { accent: '#C98A5A', ring: '#B87333', bar: 'linear-gradient(90deg,#8C5A2B,#C98A5A)' },
  SILVER: { accent: '#D9D9D9', ring: '#C0C0C0', bar: 'linear-gradient(90deg,#8E8E8E,#E2E2E2)' },
  GOLD: { accent: '#E2C25B', ring: '#C9A227', bar: 'linear-gradient(90deg,#A8841C,#E8CB6A)' },
  MAMAIS01: { accent: '#FFFFFF', ring: '#FFFFFF', bar: '#FFFFFF' },
};

export const tierStyle = (tier) => TIER_STYLE[tier?.code] || TIER_STYLE.none;

/** 2.000.000đ → "2tr", 500.000đ → "500k" (dùng trong bậc thang hạng). */
export const shortVND = (n) => {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}tr`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return `${n}đ`;
};

export const GENDER_OPTIONS = [
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
  { value: 'other', label: 'Khác' },
  { value: 'undisclosed', label: 'Không muốn tiết lộ' },
];
