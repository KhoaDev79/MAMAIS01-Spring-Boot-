'use client';

import { createContext, createElement, useCallback, useContext, useSyncExternalStore } from 'react';
import { getSiteImagesAPI } from '@/api/uploadApi';

/**
 * Các vị trí ảnh trên website mà admin thay được ở Admin → Product Grid (không cần sửa code).
 * `default` là ảnh đang dùng khi chưa thay; `hint` là tỉ lệ / kích thước nên dùng.
 */
export const SITE_IMAGE_SLOTS = [
  { key: 'home.hero', group: 'Trang chủ', label: 'Ảnh / video bìa toàn màn hình (đầu trang)',
    hint: 'Ngang, tối thiểu 1920×1080 · hoặc video MP4 ≤ 100 MB (tự phát, tắt tiếng, lặp lại)', video: true,
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025375/cover-2-scaled_ydf5gi.jpg' },
  { key: 'home.banner1', group: 'Trang chủ', label: 'Banner ngang (ngay dưới video)', hint: 'Ảnh ngang, rộng tối thiểu 2400px — tràn màn hình, cao theo tỷ lệ ảnh',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025376/PIC-2-scaled_r6y44i.webp' },
  { key: 'story.mamafia', group: 'The New', label: 'Storytelling · Chapter 02 Mamafia — ảnh dọc lớn', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/534140679_1196132642529281_6808835893191097986_n_evuyoa.jpg' },
  { key: 'story.summer', group: 'The New', label: 'Storytelling · Mở đầu Nouvelle Vague — ảnh lớn', hint: 'Ngang 16:9, tối thiểu 2400×1350 — tràn màn hình',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784218200/705771708_18322567018273739_5545006753633393492_n_s2apjm.jpg' },
  { key: 'story.split1', group: 'The New', label: 'Storytelling · Chapter 01 Lookbook — Look 01', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216328/20250207_V6Cchjii_h9agg7.jpg' },
  { key: 'story.split2', group: 'The New', label: 'Storytelling · Chapter 01 Lookbook — Look 03', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216328/20250821_krNdSoJr_dtyzjj.jpg' },
  { key: 'story.look1', group: 'The New', label: 'Storytelling · Chapter 01 Lookbook — Look 02', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785924652/758396234_1484308900378319_2600780570346748470_n_osq5rp.jpg' },
  { key: 'story.look2', group: 'The New', label: 'Storytelling · Chapter 01 Lookbook — Look 04', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785945196/SSMA-BODY-LANGUAGE-TANKTOP-WHITE-5_isswyp.jpg' },
  { key: 'story.look3', group: 'The New', label: 'Storytelling · Chapter 01 Lookbook — Look 05', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/20250821_4dSyWBcz_gjeiku.jpg' },
  { key: 'story.look4', group: 'The New', label: 'Storytelling · Chapter 01 Lookbook — Look 06', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025380/PIC-3-scaled_sbsbgq.webp' },
  { key: 'story.hotel1', group: 'The New', label: 'Storytelling · Chapter 03 Hôtel Mama — ảnh 1', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216327/20250821_mXhCsfIt_c6yczc.jpg' },
  { key: 'story.hotel2', group: 'The New', label: 'Storytelling · Chapter 03 Hôtel Mama — ảnh 2', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216323/678969903_1399486102193933_3838980800124037703_n_cdqbhz.jpg' },
  { key: 'story.collage1', group: 'The New', label: 'Storytelling · Archive — ảnh 1', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/649285781_1365413625601181_342638493246252983_n_bi031t.jpg' },
  { key: 'story.collage2', group: 'The New', label: 'Storytelling · Archive — ảnh 2', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784217414/522148071_1175260187949860_7098162995044013245_n_zo5qpt.jpg' },
  { key: 'story.collage3', group: 'The New', label: 'Storytelling · Archive — ảnh 3', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784217605/515493961_1160024542806758_6765930932075476101_n_sqwick.jpg' },
  { key: 'story.collage4', group: 'The New', label: 'Storytelling · Archive — ảnh 4', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784218211/486870142_1081153040693909_2126219898395905666_n_ikon6a.jpg' },
  { key: 'story.overlap1', group: 'The New', label: 'Storytelling · Chapter 05 Summer 26 — ảnh dọc lớn', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785490501/SSMA-BOXER-GREEN-WHITE-3_avjpnt.jpg' },
  { key: 'story.overlap2', group: 'The New', label: 'Storytelling · Summer 26 — ảnh 2 (hiện không dùng)', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/624277502_1333405558801988_7621369173314374586_n_idwwbs.jpg' },
  { key: 'story.panel1', group: 'The New', label: 'Storytelling · Danh mục — Tee (hiện không dùng)', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025376/PIC-1-scaled_ftiunb.webp' },
  { key: 'story.panel2', group: 'The New', label: 'Storytelling · Danh mục — Hoodie (hiện không dùng)', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://pos.nvncdn.com/0406df-94299/ps/SSMA-FADED-LOGO-T-SHIRT-WHITE-7.jpg?v=1782300420' },
  { key: 'story.panel3', group: 'The New', label: 'Storytelling · Danh mục — Jacket (hiện không dùng)', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216323/660728981_18316083463273739_2767582169846288979_n_cqn70z.jpg' },
  { key: 'story.panel4', group: 'The New', label: 'Storytelling · Danh mục — Accessories (hiện không dùng)', hint: 'Dọc 3:4, tối thiểu 1500×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025375/cover-2-scaled_ydf5gi.jpg' },
  { key: 'story.stack1', group: 'The New', label: 'Storytelling · Banner New Season', hint: 'Ngang 16:9, tối thiểu 2400×1350 — tràn màn hình',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025376/PIC-2-scaled_r6y44i.webp' },
  { key: 'story.stack2', group: 'The New', label: 'Storytelling · Banner Street Uniform (hiện không dùng)', hint: 'Ngang 16:9, tối thiểu 2400×1350 — tràn màn hình',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216327/20250821_mXhCsfIt_c6yczc.jpg' },
  { key: 'story.stack3', group: 'The New', label: 'Storytelling · Banner cuối trang (Until next drop)', hint: 'Ngang 16:9, tối thiểu 2400×1350 — tràn màn hình',
    default: 'https://latuiatelier.com/wp-content/uploads/2025/09/LATUI-3-copy-scaled.webp' },
  { key: 'shop.banner', group: 'Trang Shop', label: 'Banner đầu trang Shop', hint: 'Mọi kích thước — banner tự cao theo tỉ lệ ảnh, không cắt',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216323/660728981_18316083463273739_2767582169846288979_n_cqn70z.jpg' },
  { key: 'shop.look1', group: 'Trang Shop', label: 'Dải 4 ảnh giới thiệu — ảnh 1', hint: 'Dọc 2:3, tối thiểu 1200×1800',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216328/20250207_V6Cchjii_h9agg7.jpg' },
  { key: 'shop.look2', group: 'Trang Shop', label: 'Dải 4 ảnh giới thiệu — ảnh 2', hint: 'Dọc 2:3, tối thiểu 1200×1800',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785924652/758396234_1484308900378319_2600780570346748470_n_osq5rp.jpg' },
  { key: 'shop.look3', group: 'Trang Shop', label: 'Dải 4 ảnh giới thiệu — ảnh 3', hint: 'Dọc 2:3, tối thiểu 1200×1800',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216327/20250821_mXhCsfIt_c6yczc.jpg' },
  { key: 'shop.look4', group: 'Trang Shop', label: 'Dải 4 ảnh giới thiệu — ảnh 4', hint: 'Dọc 2:3, tối thiểu 1200×1800',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/20250821_4dSyWBcz_gjeiku.jpg' },
  { key: 'menu.men', group: 'Menu SHOP', label: 'Ảnh menu "Men"', hint: 'Dọc 3:4',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785924652/758396234_1484308900378319_2600780570346748470_n_osq5rp.jpg' },
  { key: 'menu.women', group: 'Menu SHOP', label: 'Ảnh menu "Women"', hint: 'Dọc 3:4',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785945196/SSMA-BODY-LANGUAGE-TANKTOP-WHITE-5_isswyp.jpg' },
  { key: 'menu.accessories', group: 'Menu SHOP', label: 'Ảnh menu "Accessories"', hint: 'Dọc 3:4',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/20250821_4dSyWBcz_gjeiku.jpg' },
  { key: 'menu.mobileBackground', group: 'Menu SHOP', label: 'Nền menu trên điện thoại', hint: 'Dọc, ~1080×1920',
    default: 'https://pos.nvncdn.com/0406df-94299/ps/SSMA-FADED-LOGO-T-SHIRT-WHITE-7.jpg?v=1782300420' },
  { key: 'help.hero', group: 'Trang Trợ giúp', label: 'Ảnh đầu trang Trợ giúp', hint: 'Ngang 16:9, tối thiểu 2400×1350 (phủ lớp trắng mờ — ảnh sáng màu đẹp hơn)',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025375/cover-2-scaled_ydf5gi.jpg' },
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

/**
 * Ảnh KHÔNG thay riêng vì đã nằm trong bố cục ở Admin → Product Grid: toàn bộ ảnh trang The New ("Bố cục The New")
 * và dải 4 ảnh trang Shop ("Bố cục trang Shop"). Các vị trí này chỉ là ảnh dự phòng cố định trong code.
 */
const isFixed = (s) => s.group === 'The New' || /^shop\.look\d$/.test(s.key);
/**
 * Vẫn thay được nhưng thẻ đổi ảnh nằm trong tab bố cục của trang đó (mỗi ảnh chỉ 1 nơi quản lý):
 * - banner đầu trang Shop → Product Grid → "Bố cục trang Shop";
 * - ảnh / video bìa + banner trang chủ → Product Grid → "Bố cục Trang chủ" (ảnh đã thay ở đây trước kia vẫn là ảnh
 *   của bố cục mặc định cho tới khi admin lưu bố cục trang chủ).
 */
const IN_PRODUCT_GRID = new Set(['shop.banner', 'home.hero', 'home.banner1']);
/** Vị trí hiện ở Product Grid → tab "Ảnh Menu · Đăng nhập · Trợ giúp". */
export const ADMIN_SLOTS = SITE_IMAGE_SLOTS.filter((s) => !isFixed(s) && !IN_PRODUCT_GRID.has(s.key));
/** Thông tin 1 vị trí ảnh theo key. */
export const siteImageSlot = (key) => SITE_IMAGE_SLOTS.find((s) => s.key === key);
const FIXED = new Set(SITE_IMAGE_SLOTS.filter(isFixed).map((s) => s.key));
/** Ảnh admin đã thay cho 1 vị trí (bỏ qua vị trí cố định trong code). */
export const overrideOf = (overrides, key) => (FIXED.has(key) ? undefined : overrides?.[key]);

const DEFAULTS = Object.fromEntries(SITE_IMAGE_SLOTS.map((s) => [s.key, s.default]));

/** Ảnh gốc (chưa thay) của 1 vị trí. */
export const defaultSiteImage = (key) => DEFAULTS[key];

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
// đã có ảnh tải sẵn từ server → không cần gọi API lần nữa (vẫn nghe refreshSiteImages() của trang admin)
const subscribeSeeded = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const EMPTY = {}; // hằng số: React yêu cầu snapshot giữ nguyên giữa các lần gọi

/**
 * Ảnh đã thay, tải sẵn ở server (app/layout.js) → trang hiện ĐÚNG ảnh ngay từ HTML đầu tiên: không hiện ảnh gốc
 * rồi mới đổi (nháy ảnh, tải 2 lần). `undefined` = server không lấy được → trình duyệt tự tải như cũ.
 */
const SiteImagesContext = createContext(undefined);
export function SiteImagesProvider({ images, children }) {
  return createElement(SiteImagesContext.Provider, { value: images }, children);
}

/**
 * Ảnh của 1 vị trí: ảnh admin đã thay, nếu chưa thay thì ảnh mặc định (vị trí cố định — The New, dải ảnh Shop: luôn ảnh mặc định trong code).
 * Dùng: `const img = useSiteImages(); <img src={img('shop.banner')} />`
 */
export function useSiteImages() {
  const seed = useContext(SiteImagesContext);
  const current = useSyncExternalStore(
    seed ? subscribeSeeded : subscribe,
    () => (loaded ? overrides : seed || EMPTY),
    () => seed || EMPTY,
  );
  return useCallback((key) => overrideOf(current, key) || DEFAULTS[key], [current]);
}
