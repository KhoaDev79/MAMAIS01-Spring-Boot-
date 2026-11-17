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
const SEE_COLLECTIONS = { href: '/collections', label: 'Xem bộ sưu tập' };

/**
 * Fashion Storytelling (trang STORY_PATH). Mỗi mục là 1 trang toàn màn hình; thứ tự mảng = thứ tự hiển thị.
 *  - type: 'editorial' | 'fullscreen' | 'split' | 'asymmetric' | 'fullwidth' | 'collage' | 'overlap'
 *  - enabled: false để tắt · surface: 'white' | 'stone' | 'ink' (nền) · images: ô ảnh (lib/siteImages.js, nhóm Trang chủ)
 *  - title / tagline / kicker / link { href, label } · split: ratio 'equal' | 'wide-left' | 'wide-right'
 *  - asymmetric: side 'left' | 'right' (phía ảnh lớn)
 */
export const HOME_STORY = [
  { id: 'ch1', type: 'editorial', surface: 'white', kicker: 'Chương 01', title: 'Mamafia',
    tagline: 'Quiet power, worn loud.', link: SEE_COLLECTIONS, images: [img('story.mamafia')] },
  { id: 'ch2', type: 'fullscreen', surface: 'white', title: 'Summer 26', tagline: 'Light that stays after dark.',
    images: [img('story.summer')] },
  { id: 'ch3', type: 'split', surface: 'stone', ratio: 'wide-left', title: 'Mama is 01', link: SEE_COLLECTIONS,
    images: [img('story.split1'), img('story.split2')] },
  { id: 'ch4', type: 'asymmetric', surface: 'white', side: 'left', title: 'Hôtel Mama', tagline: 'Check in. Never check out.',
    link: SEE_COLLECTIONS, images: [img('story.hotel1'), img('story.hotel2')] },
  { id: 'ch5', type: 'fullwidth', title: 'SS26', tagline: 'The new silhouette.', images: [img('story.wide')] },
  { id: 'ch6', type: 'collage', surface: 'stone', title: 'Archive', tagline: 'Pieces that outlive the season.', link: SEE_COLLECTIONS,
    images: [img('story.collage1'), img('story.collage2'), img('story.collage3'), img('story.collage4')] },
  { id: 'ch7', type: 'overlap', surface: 'ink', title: 'SS26 Collection', tagline: 'Made for the ones who stay late.', link: SEE_COLLECTIONS,
    images: [img('story.overlap1'), img('story.overlap2')] },
];
