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
  { key: 'story.mamafia', group: 'Trang chủ', label: 'Storytelling · Mamafia (editorial) — ảnh dọc', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/534140679_1196132642529281_6808835893191097986_n_evuyoa.jpg' },
  { key: 'story.summer', group: 'Trang chủ', label: 'Storytelling · Mở đầu Nouvelle Vague — ảnh lớn', hint: 'Ngang 16:9 hoặc dọc, tối thiểu 2400px — mở rộng tràn màn hình khi cuộn',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784218200/705771708_18322567018273739_5545006753633393492_n_s2apjm.jpg' },
  { key: 'story.split1', group: 'Trang chủ', label: 'Storytelling · Lookbook ngang — Look 01', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216328/20250207_V6Cchjii_h9agg7.jpg' },
  { key: 'story.split2', group: 'Trang chủ', label: 'Storytelling · Lookbook ngang — Look 03', hint: 'Dọc 4:5 — máy tính hiển thị khung ngang 4:3, tối thiểu 2000×1600',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216328/20250821_krNdSoJr_dtyzjj.jpg' },
  { key: 'story.look1', group: 'Trang chủ', label: 'Storytelling · Lookbook ngang — Look 02', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785924652/758396234_1484308900378319_2600780570346748470_n_osq5rp.jpg' },
  { key: 'story.look2', group: 'Trang chủ', label: 'Storytelling · Lookbook ngang — Look 04', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785945196/SSMA-BODY-LANGUAGE-TANKTOP-WHITE-5_isswyp.jpg' },
  { key: 'story.look3', group: 'Trang chủ', label: 'Storytelling · Lookbook ngang — Look 05', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/20250821_4dSyWBcz_gjeiku.jpg' },
  { key: 'story.look4', group: 'Trang chủ', label: 'Storytelling · Lookbook ngang — Look 06', hint: 'Dọc 4:5 — máy tính hiển thị khung ngang 4:3, tối thiểu 2000×1600',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025380/PIC-3-scaled_sbsbgq.webp' },
  { key: 'story.hotel1', group: 'Trang chủ', label: 'Storytelling · Hôtel Mama — ảnh lớn', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216327/20250821_mXhCsfIt_c6yczc.jpg' },
  { key: 'story.hotel2', group: 'Trang chủ', label: 'Storytelling · Hôtel Mama — ảnh nhỏ', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216323/678969903_1399486102193933_3838980800124037703_n_cdqbhz.jpg' },
  { key: 'story.collage1', group: 'Trang chủ', label: 'Storytelling · Archive (collage) — ảnh 1', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/649285781_1365413625601181_342638493246252983_n_bi031t.jpg' },
  { key: 'story.collage2', group: 'Trang chủ', label: 'Storytelling · Archive (collage) — ảnh 2', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784217414/522148071_1175260187949860_7098162995044013245_n_zo5qpt.jpg' },
  { key: 'story.collage3', group: 'Trang chủ', label: 'Storytelling · Archive (collage) — ảnh 3', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784217605/515493961_1160024542806758_6765930932075476101_n_sqwick.jpg' },
  { key: 'story.collage4', group: 'Trang chủ', label: 'Storytelling · Archive (collage) — ảnh 4', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784218211/486870142_1081153040693909_2126219898395905666_n_ikon6a.jpg' },
  { key: 'story.overlap1', group: 'Trang chủ', label: 'Storytelling · Summer 26 — ảnh nền', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1785490501/SSMA-BOXER-GREEN-WHITE-3_avjpnt.jpg' },
  { key: 'story.overlap2', group: 'Trang chủ', label: 'Storytelling · Summer 26 — ảnh đè', hint: 'Dọc 4:5, tối thiểu 1600×2000',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216322/624277502_1333405558801988_7621369173314374586_n_idwwbs.jpg' },
  { key: 'story.panel1', group: 'Trang chủ', label: 'Storytelling · 4 góc danh mục — Tee', hint: 'Vuông 1:1, tối thiểu 1600×1600',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025376/PIC-1-scaled_ftiunb.webp' },
  { key: 'story.panel2', group: 'Trang chủ', label: 'Storytelling · 4 góc danh mục — Hoodie', hint: 'Vuông 1:1, tối thiểu 1600×1600',
    default: 'https://pos.nvncdn.com/0406df-94299/ps/SSMA-FADED-LOGO-T-SHIRT-WHITE-7.jpg?v=1782300420' },
  { key: 'story.panel3', group: 'Trang chủ', label: 'Storytelling · 4 góc danh mục — Jacket', hint: 'Vuông 1:1, tối thiểu 1600×1600',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216323/660728981_18316083463273739_2767582169846288979_n_cqn70z.jpg' },
  { key: 'story.panel4', group: 'Trang chủ', label: 'Storytelling · 4 góc danh mục — Accessories', hint: 'Vuông 1:1, tối thiểu 1600×1600',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025375/cover-2-scaled_ydf5gi.jpg' },
  { key: 'story.stack1', group: 'Trang chủ', label: 'Storytelling · Banner xếp tầng — 1 (New Season)', hint: 'Ngang 16:9, tối thiểu 2400×1350 — toàn màn hình',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1786025376/PIC-2-scaled_r6y44i.webp' },
  { key: 'story.stack2', group: 'Trang chủ', label: 'Storytelling · Banner xếp tầng — 2 (Street Uniform)', hint: 'Ngang 16:9, tối thiểu 2400×1350 — toàn màn hình',
    default: 'https://res.cloudinary.com/bziesgty/image/upload/v1784216327/20250821_mXhCsfIt_c6yczc.jpg' },
  { key: 'story.stack3', group: 'Trang chủ', label: 'Storytelling · Banner xếp tầng — 3 (Until next drop)', hint: 'Ngang 16:9, tối thiểu 2400×1350 — toàn màn hình',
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
