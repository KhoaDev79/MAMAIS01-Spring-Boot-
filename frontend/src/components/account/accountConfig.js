import { UserRound, Package, Heart, MapPin, Gift, LockKeyhole, Mail } from 'lucide-react';

/** Các mục menu trang tài khoản (thứ tự hiển thị). Không có "Đánh giá đơn hàng" (shop không làm đánh giá — P1). */
export const ACCOUNT_MENU = [
  { key: 'profile', href: '/account/profile', label: 'Thông tin tài khoản', icon: UserRound },
  { key: 'orders', href: '/account/orders', label: 'Lịch sử đơn hàng', icon: Package },
  { key: 'wishlist', href: '/wishlist', label: 'Yêu thích', icon: Heart },
  { key: 'addresses', href: '/account/addresses', label: 'Địa chỉ đã lưu', icon: MapPin },
  { key: 'membership', href: '/account/membership', label: 'Khách hàng thân thiết', icon: Gift },
  { key: 'security', href: '/account/security', label: 'Đổi mật khẩu', icon: LockKeyhole },
  { key: 'contact', href: '/account/contact', label: 'Liên hệ shop', icon: Mail },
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

export { orderCode } from '@/utils/orderCode';

/**
 * Màu thẻ + huy hiệu theo hạng (khóa theo `code`; admin chỉ đổi tên / mốc / %, không đổi mã). Lên hạng → thẻ đổi màu:
 * chưa có hạng = đen; Đồng / Bạc / Vàng = nền kim loại tối (chữ trắng vẫn đủ tương phản); MAMAIS01 = đen tuyền viền ánh kim.
 * - `card`: nền thẻ · `badge`: nền huy hiệu · `icon`: màu ngôi sao · `bar`: thanh tiến độ khi hướng tới hạng này.
 */
export const TIER_STYLE = {
  none: {
    card: 'radial-gradient(120% 90% at 100% 0%, #2A2A2A 0%, #111 55%)',
    badge: 'rgba(255,255,255,0.06)', ring: 'rgba(255,255,255,0.55)', icon: '#FFFFFF', bar: '#FFFFFF',
  },
  BRONZE: {
    card: 'linear-gradient(135deg, #3A2111 0%, #7A4B26 45%, #4F2E15 70%, #24140A 100%)',
    badge: 'linear-gradient(135deg, #F3CFA6 0%, #C98A5A 45%, #8C5A2B 100%)', ring: 'rgba(255,255,255,0.35)', icon: '#FFFFFF',
    bar: 'linear-gradient(90deg, #8C5A2B, #E0A877)',
  },
  SILVER: {
    card: 'linear-gradient(135deg, #2F3338 0%, #6B7279 45%, #4A5056 70%, #23272B 100%)',
    badge: 'linear-gradient(135deg, #FFFFFF 0%, #C9CDD2 45%, #8A9098 100%)', ring: 'rgba(255,255,255,0.45)', icon: '#3A3F45',
    bar: 'linear-gradient(90deg, #8A9098, #F1F3F5)',
  },
  GOLD: {
    card: 'linear-gradient(135deg, #3D2F08 0%, #8C6B14 45%, #5E480D 70%, #261D04 100%)',
    badge: 'linear-gradient(135deg, #FFF0B8 0%, #E2C25B 45%, #A8841C 100%)', ring: 'rgba(255,255,255,0.4)', icon: '#5E480D',
    bar: 'linear-gradient(90deg, #A8841C, #F5DC85)',
  },
  MAMAIS01: {
    card: 'radial-gradient(120% 90% at 100% 0%, #1C1C1C 0%, #000 60%)',
    badge: 'linear-gradient(135deg, #FFFFFF 0%, #9A9A9A 100%)', ring: '#FFFFFF', icon: '#111', bar: '#FFFFFF',
  },
};

export const tierStyle = (tier) => TIER_STYLE[tier?.code] || TIER_STYLE.none;

/** 2.000.000đ → "2tr", 500.000đ → "500k" (dùng trong bậc thang hạng). */
export const shortVND = (n) => {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}tr`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return `${n}\u00A0VND`;
};

export const GENDER_OPTIONS = [
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
  { value: 'other', label: 'Khác' },
  { value: 'undisclosed', label: 'Không muốn tiết lộ' },
];
