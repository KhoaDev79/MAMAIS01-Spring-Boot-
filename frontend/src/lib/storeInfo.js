/**
 * Thông tin cửa hàng dùng chung (trang Liên hệ, bản đồ, màn THE NEW, chân trang).
 * File thường (không 'use client') → dùng được cả ở server component lẫn client component.
 */

export const STORE_EMAIL = 'contact@mamae.com';
export const STORE_PHONE = '+84 387 466 222';
export const STORE_PHONE_TEL = '+84387466222';

/** Địa chỉ hiển thị trên bản đồ. */
export const STORE_ADDRESS = '496/32/15 Dương Quảng Hàm, Phường An Nhơn, TP. Hồ Chí Minh';
/** Địa chỉ đầy đủ theo dòng (trang Liên hệ). */
export const STORE_ADDRESS_LINES = ['496/32/15 Dương Quảng Hàm', 'Phường An Nhơn, Quận Gò Vấp', 'TP. Hồ Chí Minh, Việt Nam 70000'];

/**
 * Toạ độ chính xác của cửa hàng: Google Maps → chuột phải đúng chỗ cửa hàng → bấm dòng toạ độ đầu tiên để copy.
 * Ghim bằng toạ độ → chỉ 1 marker đúng chỗ. Để null thì tạm tìm theo địa chỉ (Google có thể ra nhiều kết quả hẻm 496).
 */
export const STORE_LATLNG = '10.836549,106.685004';
const q = encodeURIComponent(STORE_LATLNG || STORE_ADDRESS);
/** Bản đồ nhúng (không cần API key), ghim tại toạ độ / địa chỉ. */
export const MAP_EMBED_URL = `https://maps.google.com/maps?q=${q}&z=17&hl=vi&output=embed`;
/** Mở Google Maps (app trên điện thoại) ở chế độ chỉ đường tới cửa hàng. */
export const DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${q}`;

export const SOCIAL_LINKS = [
  { label: 'TikTok', href: 'https://www.tiktok.com/@_oow.kah?_r=1&_t=ZS-97hxiIRSJ76' },
  { label: 'Instagram', href: 'https://www.instagram.com/_oow.kah?igsh=MzlwYXp3YjRhejZo&utm_source=qr' },
  { label: 'Facebook', href: 'https://www.facebook.com/minh.khoa.908020/' },
];
