/**
 * Dữ liệu giao diện trang chủ (chỉ phần hiển thị — không phải dữ liệu nghiệp vụ).
 *
 * Mỗi ảnh trỏ tới 1 "ô ảnh" (`slot`) khai báo ở lib/siteImages.js → admin thay ảnh ở trang
 * Admin → Hình ảnh website, không cần sửa code. Muốn thêm / bớt / đổi thứ tự / tắt 1 cụm: sửa mảng dưới đây.
 *
 * Kiểu bố cục cụm banner (`layout`):
 *  - 'full'  : 1 ảnh tràn ngang
 *  - 'split' : 2 ảnh cạnh nhau (điện thoại: xếp dọc)
 */
export const HOME_BANNERS = [
  { id: 'banner-1', enabled: true, layout: 'full', images: [{ slot: 'home.banner1', alt: 'MAMAIS01 campaign' }] },
  {
    id: 'banner-2', enabled: true, layout: 'split', images: [
      { slot: 'home.banner2a', alt: 'MAMAIS01 campaign' },
      { slot: 'home.banner2b', alt: 'MAMAIS01 campaign' },
    ],
  },
  { id: 'banner-3', enabled: true, layout: 'full', images: [{ slot: 'home.banner3', alt: 'MAMAIS01 campaign' }] },
];

/**
 * Hiệu ứng banner theo vị trí cuộn (gắn trực tiếp với vị trí cuộn → cuộn ngược lên là phóng lại ngay):
 *  - frameFrom → frameTo: cả khung ảnh thu lại khi banner đi từ giữa màn hình lên khỏi đỉnh (lộ nền trắng);
 *  - imageFrom → imageTo: ảnh trong khung lùi nhẹ suốt quãng banner đi qua màn hình.
 */
export const BANNER_MOTION = { frameFrom: 1, frameTo: 0.82, imageFrom: 1.1, imageTo: 1 };

/** Trang Fashion Storytelling (THE NEW ở cuối trang chủ dẫn sang). */
export const STORY_PATH = '/the-new';

const img = (slot, alt = 'MAMAIS01 lookbook') => ({ slot, alt });
/** Ảnh kèm chú thích (hiện khi rê chuột / dưới ảnh lookbook). */
const cap = (slot, caption) => ({ slot, alt: `MAMAIS01 ${caption}`, caption });
const SEE_COLLECTIONS = { href: '/collections', label: 'Xem bộ sưu tập' };

/**
 * Fashion Storytelling (trang STORY_PATH, cuộn liên tục). Thứ tự mảng = thứ tự hiển thị.
 *  - type ảnh tĩnh: 'editorial' | 'fullscreen' | 'split' | 'asymmetric' | 'fullwidth' | 'collage' | 'overlap'
 *  - type động: 'intro' (ảnh mở rộng khi cuộn) | 'marquee' (items: chữ chạy) | 'horizontal' (lookbook ngang)
 *    | 'products' (sản phẩm nổi bật kéo ngang; min / max số món) | 'statement' (lines, href, label)
 *  - image.caption: chú thích ảnh (collage: hiện khi rê chuột; lookbook: dưới ảnh)
 *  - enabled: false để tắt · surface: 'white' | 'stone' | 'ink' (nền) · images: ô ảnh (lib/siteImages.js, nhóm Trang chủ)
 *  - title / tagline / kicker / link { href, label } · split: ratio 'equal' | 'wide-left' | 'wide-right'
 *  - asymmetric: side 'left' | 'right' (phía ảnh lớn)
 */
export const HOME_STORY = [
  // mở đầu: ảnh trong "cửa sổ" mở rộng tràn màn hình khi cuộn
  { id: 'intro', type: 'intro', kicker: 'Issue 01 — Spring / Summer 26', title: 'The New',
    tagline: 'Light that stays after dark.', images: [img('story.summer')] },
  // chữ chạy theo tốc độ cuộn
  { id: 'names', type: 'marquee', items: ['Mamafia', 'Summer 26', 'Hôtel Mama', 'Mama is 01', 'Archive'] },
  { id: 'ch1', type: 'editorial', surface: 'white', kicker: 'Chương 01', title: 'Mamafia',
    tagline: 'Quiet power, worn loud.', link: SEE_COLLECTIONS, images: [img('story.mamafia')] },
  // lookbook trượt ngang (máy tính: cuộn dọc → trượt ngang; điện thoại: vuốt)
  { id: 'lookbook', type: 'horizontal', surface: 'stone', kicker: 'Chương 02 — Lookbook', title: 'Mama is 01',
    tagline: 'Six looks, one attitude.', link: SEE_COLLECTIONS,
    images: [
      cap('story.split1', 'Look 01'), cap('story.look1', 'Look 02'), cap('story.split2', 'Look 03'),
      cap('story.look2', 'Look 04'), cap('story.look3', 'Look 05'), cap('story.look4', 'Look 06'),
    ] },
  // sản phẩm nổi bật kéo / vuốt ngang (API sản phẩm nổi bật; ít hơn `min` món thì thêm hàng mới về)
  { id: 'featured', type: 'products', surface: 'white', kicker: 'Selected pieces', title: 'Nổi bật',
    min: 8, max: 12 },
  { id: 'ch4', type: 'asymmetric', surface: 'white', side: 'left', title: 'Hôtel Mama', tagline: 'Check in. Never check out.',
    link: SEE_COLLECTIONS, images: [img('story.hotel1'), img('story.hotel2')] },
  { id: 'ch5', type: 'fullwidth', title: 'SS26', tagline: 'The new silhouette.', images: [img('story.wide')] },
  { id: 'ch6', type: 'collage', surface: 'stone', title: 'Archive', tagline: 'Pieces that outlive the season.', link: SEE_COLLECTIONS,
    images: [
      cap('story.collage1', 'Archive — 01'), cap('story.collage2', 'Archive — 02'),
      cap('story.collage3', 'Archive — 03'), cap('story.collage4', 'Archive — 04'),
    ] },
  { id: 'ch7', type: 'overlap', surface: 'ink', title: 'SS26 Collection', tagline: 'Made for the ones who stay late.', link: SEE_COLLECTIONS,
    images: [img('story.overlap1'), img('story.overlap2')] },
  // lời kết cực lớn dẫn sang trang Shop
  { id: 'cta', type: 'statement', lines: ['Shop', 'The New'], href: '/shop', label: 'Mua sắm ngay' },
];
