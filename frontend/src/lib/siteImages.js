'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { getSiteImagesAPI } from '@/api/uploadApi';

/**
 * Các vị trí ảnh trên website mà admin thay được ở trang "Hình ảnh website" (không cần sửa code).
 * `default` là ảnh đang dùng khi chưa thay; `hint` là tỉ lệ / kích thước nên dùng.
 */
export const SITE_IMAGE_SLOTS = [
  { key: 'home.hero', group: 'Trang chủ', label: 'Ảnh / video bìa toàn màn hình (đầu trang)',
    hint: 'Ngang, tối thiểu 1920×1080 · hoặc video MP4 ≤ 100 MB (tự phát, tắt tiếng, lặp lại)', video: true,
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025375/cover-2-scaled_ydf5gi.jpg' },
  { key: 'home.banner1', group: 'Trang chủ', label: 'Banner 1 — ảnh ngang (ngay dưới video)', hint: 'Ngang 16:9, tối thiểu 2400×1350',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025376/PIC-2-scaled_r6y44i.webp' },
  { key: 'home.banner2a', group: 'Trang chủ', label: 'Banner 2 — ảnh trái', hint: 'Dọc 4:5, ~1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025376/PIC-1-scaled_ftiunb.webp' },
  { key: 'home.banner2b', group: 'Trang chủ', label: 'Banner 2 — ảnh phải', hint: 'Dọc 4:5, ~1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025380/PIC-3-scaled_sbsbgq.webp' },
  { key: 'home.banner3', group: 'Trang chủ', label: 'Banner 3 — ảnh ngang', hint: 'Ngang 16:9, tối thiểu 2400×1350',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216323/660728981_18316083463273739_2767582169846288979_n_cqn70z.jpg' },
  { key: 'shop.banner', group: 'Trang Shop', label: 'Banner đầu trang Shop', hint: 'Mọi kích thước — banner tự cao theo tỉ lệ ảnh, không cắt',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216323/660728981_18316083463273739_2767582169846288979_n_cqn70z.jpg' },
  { key: 'menu.men', group: 'Menu SHOP', label: 'Ảnh menu "Men"', hint: 'Dọc 3:4',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785924652/758396234_1484308900378319_2600780570346748470_n_osq5rp.jpg' },
  { key: 'menu.women', group: 'Menu SHOP', label: 'Ảnh menu "Women"', hint: 'Dọc 3:4',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785945196/SSMA-BODY-LANGUAGE-TANKTOP-WHITE-5_isswyp.jpg' },
  { key: 'menu.accessories', group: 'Menu SHOP', label: 'Ảnh menu "Accessories"', hint: 'Dọc 3:4',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/20250821_4dSyWBcz_gjeiku.jpg' },
  { key: 'menu.mobileBackground', group: 'Menu SHOP', label: 'Nền menu trên điện thoại', hint: 'Dọc, ~1080×1920',
    default: 'https://pos.nvncdn.com/0406df-94299/ps/SSMA-FADED-LOGO-T-SHIRT-WHITE-7.jpg?v=1782300420' },
  { key: 'auth.banner', group: 'Trang đăng nhập', label: 'Ảnh nền trang đăng nhập', hint: 'Ngang, tối thiểu 1920×1080',
    default: 'https://latuiatelier.com/wp-content/uploads/2025/09/LATUI-3-copy-scaled.webp' },
];

/** URL là video (Cloudinary /video/upload/ hoặc đuôi mp4 / webm / mov)? */
export const isVideoUrl = (url) => !!url && (/\/video\/upload\//.test(url) || /\.(mp4|webm|mov)(\?|$)/i.test(url));

/** Ảnh khung đầu của video Cloudinary — hiện trong lúc video đang tải. */
export const videoPoster = (url) => (/\/video\/upload\//.test(url)
  ? url.replace(/\/video\/upload\/(q_auto\/)?/, '/video/upload/so_0,f_auto,q_auto/').replace(/\.(mp4|webm|mov)(\?.*)?$/i, '.jpg')
  : undefined);

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

const DEFAULTS = Object.fromEntries(SITE_IMAGE_SLOTS.map((s) => [s.key, s.default]));

// Tải ảnh đã thay 1 lần cho cả website (dùng chung giữa các component)
let overrides = {};
let loaded = false;
let loading = null;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function refreshSiteImages() {
  loading = getSiteImagesAPI()
    .then(({ data }) => { overrides = data.images || {}; })
    .catch(() => {}) // lỗi mạng: dùng ảnh mặc định
    .finally(() => { loaded = true; loading = null; emit(); });
  return loading;
}

const subscribe = (cb) => {
  listeners.add(cb);
  if (!loaded && !loading) refreshSiteImages();
  return () => listeners.delete(cb);
};
const snapshot = () => overrides;
const EMPTY = {}; // hằng số: React yêu cầu snapshot giữ nguyên giữa các lần gọi
const serverSnapshot = () => EMPTY;

/**
 * Ảnh của 1 vị trí: ảnh admin đã thay, nếu chưa thay thì ảnh mặc định.
 * Dùng: `const img = useSiteImages(); <img src={img('home.hero')} />`
 */
export function useSiteImages() {
  const current = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return useCallback((key) => current[key] || DEFAULTS[key], [current]);
}
