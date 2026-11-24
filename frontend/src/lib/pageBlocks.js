'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { getPageLayoutAPI } from '@/api/pageLayoutApi';
import { THE_NEW_BLOCKS, HOME_BLOCKS } from '@/content/homeContent';

/**
 * Bố cục trang nội dung do admin xếp (Admin → Product Grid): The New, Trang chủ.
 *
 * 1 khối = { type, hidden, kicker, title, tagline, notes[], items[], media: [{ url | slot, caption, product? }], count }
 *  - media.product (chỉ khối có `slots`): id sản phẩm admin chọn; url = ảnh nào của sản phẩm đó (trống = ảnh đầu tiên).
 *  - media.url: ảnh / video admin tải lên · media.slot: ô ảnh mặc định ở lib/siteImages.js (bố cục mặc định trong code).
 *  - Dải chữ dưới khối: trái = danh sách đánh số (chú thích ảnh, hoặc `items`), phải = "KICKER — TITLE", tagline, notes.
 * Khớp kiểm tra ở server (PageLayoutService).
 */

/* ───────────── thư viện khối của The New + Trang chủ ───────────── */

/**
 * media: [ít nhất, nhiều nhất, bước] · video: nhận video · text: có dải chữ · group: nhóm trong bảng chọn khối.
 * shape: sơ đồ minh họa — cols (lưới), cells ('I' ảnh, 'T' chữ, 'P' sản phẩm), bleed (tràn mép), tall / wide.
 */
export const BLOCK_TYPES = {
  hero: { group: 'Ảnh tràn màn hình', label: 'Ảnh / video bìa toàn màn hình', media: [1, 1, 1], video: true, text: true,
    shape: { cols: 1, cells: 'I', bleed: true, h: 'tall' } },
  banner: { group: 'Ảnh tràn màn hình', label: 'Banner ngang full màn hình', media: [1, 1, 1], video: true, text: true,
    shape: { cols: 1, cells: 'I', bleed: true, h: 'wide' } },
  scaleFull: { group: 'Ảnh tràn màn hình', label: 'Banner ngang thu nhỏ khi cuộn', media: [1, 1, 1], text: true,
    shape: { cols: 1, cells: 'I', h: 'wide', inset: true } },
  scaleSplit: { group: 'Ảnh tràn màn hình', label: '2 ảnh dọc thu nhỏ khi cuộn', media: [2, 2, 1], text: true,
    shape: { cols: 2, cells: 'II', h: 'tall', inset: true } },
  grid2: { group: 'Lưới ảnh ghép', label: 'Ảnh dọc ghép 2 cột (2–12 ảnh)', media: [2, 12, 2], text: true,
    shape: { cols: 2, cells: 'IIII', bleed: true, gapless: true } },
  grid3: { group: 'Lưới ảnh ghép', label: 'Ảnh dọc ghép 3 cột (3–12 ảnh)', media: [3, 12, 3], text: true,
    shape: { cols: 3, cells: 'III', bleed: true, gapless: true } },
  grid4: { group: 'Lưới ảnh ghép', label: 'Ảnh dọc ghép 4 cột (4–12 ảnh)', media: [4, 12, 4], text: true,
    shape: { cols: 4, cells: 'IIII', bleed: true, gapless: true } },
  gridCross: { group: 'Lưới ảnh ghép', label: '4 ảnh ghép cách chữ thập', media: [4, 4, 1], text: true,
    shape: { cols: 2, cells: 'IIII', bleed: true } },
  portrait: { group: 'Ảnh trong lề', label: 'Ảnh dọc lẻ thật lớn', media: [1, 1, 1], text: true,
    shape: { cols: 5, cells: [['_'], ['I', 3], ['_']], h: 'tall' } },
  bannerInset: { group: 'Ảnh trong lề', label: 'Banner ngang trong lề', media: [1, 1, 1], video: true, text: true,
    shape: { cols: 1, cells: 'I', h: 'wide', inset: true } },
  pair: { group: 'Ảnh trong lề', label: '2 ảnh dọc cạnh nhau', media: [2, 2, 1], text: true,
    shape: { cols: 2, cells: 'II', inset: true } },
  split: { group: 'Ảnh + chữ', label: 'Ảnh trái + chữ phải', media: [1, 1, 1], text: true,
    shape: { cols: 2, cells: 'IT' } },
  splitRight: { group: 'Ảnh + chữ', label: 'Chữ trái + ảnh phải', media: [1, 1, 1], text: true,
    shape: { cols: 2, cells: 'TI' } },
  text: { group: 'Chữ & sản phẩm', label: 'Đoạn chữ canh giữa', media: [0, 0, 1], text: true,
    shape: { cols: 1, cells: 'T' } },
  // slots: admin tự chọn sản phẩm (+ ảnh nào của sản phẩm); chọn ít hơn `count` → phần còn lại tự lấy nổi bật
  products: { group: 'Chữ & sản phẩm', label: 'Dải sản phẩm vuốt ngang', media: [0, 24, 1], text: true, products: true,
    slots: true, shape: { cols: 5, cells: 'PPPPP' } },
  // fixedCount: luôn đúng 4 ô (không có ô nhập số lượng); mỗi ô chọn 1 sản phẩm + ảnh của nó, ô trống → tự lấy nổi bật
  productsGrid: { group: 'Chữ & sản phẩm', label: '4 sản phẩm lưới 2×2 trong lề', media: [0, 4, 4], text: true, products: true,
    fixedCount: 4, slots: true, shape: { cols: 2, cells: 'PPPP', inset: true } },
};
export const BLOCK_GROUPS = ['Ảnh tràn màn hình', 'Lưới ảnh ghép', 'Ảnh trong lề', 'Ảnh + chữ', 'Chữ & sản phẩm'];

/* ───────────── các trang ───────────── */

export const PAGES = {
  'the-new': { label: 'The New', path: '/the-new', defaults: THE_NEW_BLOCKS },
  home: { label: 'Trang chủ', path: '/', defaults: HOME_BLOCKS,
    note: 'Ảnh / video bìa và banner trang chủ đổi ngay tại đây (bấm Sửa ở từng khối rồi Lưu bố cục). Màn "THE NEW" cuối trang chủ (bản tin, mạng xã hội) luôn giữ nguyên ở cuối, không nằm trong bố cục.' },
};

/**
 * MẪU dựng sẵn: chuỗi kiểu khối. Áp dụng → ảnh đang có trong bố cục được rót lần lượt vào các khối mới
 * (thiếu thì dùng lại từ đầu) → dùng được ngay, đổi ảnh sau.
 */
export const PRESETS = [
  { id: 'editorial', label: 'Tạp chí', note: 'Bìa lớn, lưới 2 cột, ảnh dọc lẻ, banner',
    types: ['hero', 'grid2', 'portrait', 'grid2', 'banner', 'products', 'grid2', 'portrait', 'banner'] },
  { id: 'gallery', label: 'Phòng trưng bày', note: 'Nhiều lưới ảnh dày, ít chữ',
    types: ['hero', 'grid3', 'grid4', 'banner', 'grid3', 'products', 'grid2'] },
  { id: 'story', label: 'Kể chuyện', note: 'Xen kẽ ảnh + chữ hai bên',
    types: ['hero', 'text', 'split', 'splitRight', 'pair', 'products', 'split', 'banner'] },
  { id: 'motion', label: 'Banner chuyển động', note: 'Banner thu nhỏ dần khi cuộn',
    types: ['hero', 'scaleFull', 'scaleSplit', 'scaleFull', 'scaleSplit'] },
  { id: 'minimal', label: 'Tối giản', note: 'Bìa, 1 lưới, sản phẩm, banner kết',
    types: ['hero', 'grid2', 'products', 'banner'] },
];

/** Số ảnh mặc định khi tạo khối mới (lưới: 1 hàng, vd 2 cột → 2 ảnh, ít nhất 4 cho lưới 2 cột cho đẹp). */
export const initialMediaCount = (type) => {
  if (BLOCK_TYPES[type].slots) return BLOCK_TYPES[type].fixedCount || 0; // lưới 2×2: đủ 4 ô; dải: chưa chọn món nào
  const [min, , step] = BLOCK_TYPES[type].media;
  return type === 'grid2' ? 4 : Math.max(min, step > 1 ? step : min);
};

/** Khối mới trống của 1 loại. */
export function emptyBlock(type) {
  if (!BLOCK_TYPES[type]) return { type, hidden: false };
  return {
    type, hidden: false, kicker: '', title: '', tagline: '', notes: [], items: [],
    media: Array.from({ length: initialMediaCount(type) }, () => ({ url: '', caption: '' })),
    ...(BLOCK_TYPES[type].products ? { count: 12 } : {}),
  };
}

/** Khối hợp lệ để hiện ra ngoài trang (bỏ khối ẩn / loại lạ). */
export const visibleBlocks = (blocks) => (blocks || []).filter((b) => !b.hidden && BLOCK_TYPES[b.type]);

/* ───────────── kiểm tra (khớp server) ───────────── */

export const LIMITS = { text: 120, line: 160, caption: 80, notes: 10, items: 12, blocks: 40, products: [4, 24] };
const httpsUrl = (u) => /^https:\/\/\S+$/.test(u || '');

/** Lỗi của 1 khối (null = hợp lệ). */
export function blockError(b) {
  const def = BLOCK_TYPES[b.type];
  if (!def) return 'Kiểu khối không hợp lệ';
  const [min, max, step] = def.media;
  const n = b.media.length;
  if (n < min || n > max || (n && n % step)) return `Cần ${min === max ? min : `${min}–${max}`} ảnh${step > 1 ? ` (bội số của ${step})` : ''}`;
  const empty = b.media.filter((m) => !m.url).length;
  if (empty && !def.slots) return `Còn ${empty} ảnh chưa tải lên`;
  if (b.media.some((m) => m.url && !httpsUrl(m.url))) return 'Ảnh phải là link https (tải lên)';
  if (b.media.some((m) => (m.caption || '').length > LIMITS.caption)) return `Chú thích ảnh tối đa ${LIMITS.caption} ký tự`;
  if ([b.kicker, b.title, b.tagline].some((t) => (t || '').length > LIMITS.text)) return `Nhãn / tiêu đề / câu giới thiệu tối đa ${LIMITS.text} ký tự`;
  const notes = (b.notes || []).filter((t) => t.trim());
  const items = (b.items || []).filter((t) => t.trim());
  if (notes.length > LIMITS.notes) return `Tối đa ${LIMITS.notes} dòng mô tả`;
  if (notes.some((t) => t.length > LIMITS.line)) return `Mỗi dòng mô tả tối đa ${LIMITS.line} ký tự`;
  if (items.length > LIMITS.items) return `Tối đa ${LIMITS.items} dòng danh sách`;
  if (items.some((t) => t.length > LIMITS.caption)) return `Mỗi dòng danh sách tối đa ${LIMITS.caption} ký tự`;
  if (def.products && (b.count < LIMITS.products[0] || b.count > LIMITS.products[1])) return `Số sản phẩm từ ${LIMITS.products[0]} đến ${LIMITS.products[1]}`;
  return null;
}

/** Khối gửi lên server (bỏ trường chỉ dùng trong trình xếp). */
export function toPayload(b) {
  return {
    type: b.type, hidden: Boolean(b.hidden), kicker: b.kicker || '', title: b.title || '', tagline: b.tagline || '',
    notes: (b.notes || []).map((t) => t.trim()).filter(Boolean), items: (b.items || []).map((t) => t.trim()).filter(Boolean),
    media: b.media.map((m) => ({
      url: m.url, caption: m.caption || '',
      ...(BLOCK_TYPES[b.type]?.slots ? { product: m.product || '' } : {}),
    })),
    ...(BLOCK_TYPES[b.type]?.products ? { count: BLOCK_TYPES[b.type].fixedCount || Number(b.count) || 12 } : {}),
  };
}

/* ───────────── tải bố cục ngoài trang (dùng chung, 1 lần / trang) ───────────── */

const store = {}; // page → { ready, layout }
const listeners = new Set();
const pending = {};
const emit = () => listeners.forEach((l) => l());

export function refreshPageLayout(page) {
  pending[page] = getPageLayoutAPI(page)
    .then(({ data }) => { store[page] = { ready: true, layout: data?.layout || null }; })
    .catch(() => { store[page] = { ready: true, layout: null }; }) // lỗi mạng → bố cục mặc định
    .finally(() => { delete pending[page]; emit(); });
  return pending[page];
}

const LOADING = { ready: false, layout: null };
const noopSubscribe = () => () => {};

/**
 * Bố cục admin đã xếp cho 1 trang: { ready, blocks } — blocks = bố cục admin (nếu có) hoặc bố cục mặc định.
 * `initial`: bố cục tải sẵn ở server (page.js) — `null` = chưa xếp, `undefined` = server không lấy được.
 * Có `initial` → trang hiện đủ khối ngay trong HTML đầu tiên (ảnh lớn đầu trang tải sớm, không chờ API).
 * Không có → tải ở trình duyệt; `ready` = false trong lúc tải (trang hiện khung trống thay vì nháy bố cục mặc định).
 */
export function usePageLayout(page, initial) {
  const seed = useMemo(() => (initial === undefined ? null : { ready: true, layout: initial }), [initial]);
  const subscribe = useCallback((cb) => {
    listeners.add(cb);
    if (!store[page] && !pending[page]) refreshPageLayout(page);
    return () => listeners.delete(cb);
  }, [page]);
  const state = useSyncExternalStore(
    seed ? noopSubscribe : subscribe,
    () => seed || store[page] || LOADING,
    () => seed || LOADING,
  );
  const cfg = PAGES[page];
  const custom = visibleBlocks(state.layout?.blocks);
  return {
    ready: state.ready,
    custom: custom.length > 0,
    // admin ẩn hết khối → dùng bố cục mặc định (không để trang trống)
    blocks: custom.length ? custom : visibleBlocks(cfg.defaults),
  };
}
