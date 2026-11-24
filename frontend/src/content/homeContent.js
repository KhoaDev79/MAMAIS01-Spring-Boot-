/**
 * Bố cục MẶC ĐỊNH của trang chủ và trang The New (chỉ phần hiển thị).
 *
 * Admin xếp lại được ở Admin → Product Grid (lưu ở server). Khi admin chưa xếp (hoặc bấm "Về mặc định") thì trang
 * dùng các mảng dưới đây. Các kiểu khối: lib/pageBlocks.js (BLOCK_TYPES).
 *
 * Ảnh mặc định trỏ tới "ô ảnh" (`slot`) ở lib/siteImages.js; admin đổi ảnh ở Admin → Product Grid.
 * Khối: { type, kicker, title, tagline, notes[], items[], media: [{ slot | url, caption }], count }
 *  - Dải chữ dưới khối: trái = danh sách đánh số (chú thích ảnh, hoặc items), phải = "KICKER — TITLE", tagline, notes.
 *    Mẹo cân đối: số dòng cột phải (tiêu đề + tagline + notes) nên bằng số dòng danh sách bên trái.
 */

/**
 * Hiệu ứng banner "thu nhỏ khi cuộn" (khối scaleFull / scaleSplit — gắn với vị trí cuộn):
 *  - frameFrom → frameTo: cả khung ảnh thu lại khi banner đi từ giữa màn hình lên khỏi đỉnh (lộ nền trắng);
 *  - imageFrom → imageTo: ảnh trong khung lùi nhẹ suốt quãng banner đi qua màn hình.
 */
export const BANNER_MOTION = {
  frameFrom: 1, frameTo: 0.5, imageFrom: 1.1, imageTo: 1,
  // khung thu nhỏ LIÊN TỤC từ lúc banner ở giữa màn hình (0.5) cho tới khi rời hẳn đỉnh màn hình (1): cuộn tới đâu nhỏ tới đó
  frameRange: [0.5, 1],
};

/** Trang Fashion Storytelling (THE NEW ở cuối trang chủ dẫn sang). */
export const STORY_PATH = '/the-new';

const slot = (key, caption) => ({ slot: key, ...(caption ? { caption } : {}) });

/** Trang chủ: video bìa → 1 banner ngang tràn màn hình, cao theo tỷ lệ ảnh (sau đó là màn THE NEW cố định). */
export const HOME_BLOCKS = [
  { type: 'hero', media: [slot('home.hero')] },
  { type: 'banner', media: [slot('home.banner1')] },
];

/** Trang The New (Fashion Storytelling). Chữ hiển thị đồng nhất tiếng Anh. */
export const THE_NEW_BLOCKS = [
  { type: 'hero', kicker: 'Issue 01 — Spring / Summer 26', title: 'Nouvelle Vague', tagline: 'A new season starts here.',
    notes: ['Six looks, five chapters, one attitude.', 'Read the season chapter by chapter.', 'New arrivals and limited pieces.'],
    items: ['Nouvelle Vague', 'Lookbook', 'Mamafia', 'Hôtel Mama', 'Archive'], media: [slot('story.summer')] },
  // 6 ảnh = 2 cột × 3 hàng; cột phải 6 dòng (tiêu đề + tagline + 4 notes) cho cân với danh sách 6 look
  { type: 'grid2', kicker: 'Chapter 01', title: 'Mama is 01', tagline: 'Six looks, one attitude.',
    notes: ['Six looks from the new season.', 'Each one built around a single piece.', 'Shot as a series, worn as a whole.', 'Look 01 to Look 06.'],
    media: [
      slot('story.split1', 'Look 01'), slot('story.look1', 'Look 02'), slot('story.split2', 'Look 03'),
      slot('story.look2', 'Look 04'), slot('story.look3', 'Look 05'), slot('story.look4', 'Look 06'),
    ] },
  { type: 'portrait', kicker: 'Chapter 02', title: 'Mamafia', tagline: 'Quiet power, worn loud.',
    media: [slot('story.mamafia', 'Mamafia — Quiet power, worn loud')] },
  { type: 'grid2', kicker: 'Chapter 03', title: 'Hôtel Mama', tagline: 'Check in. Never check out.',
    media: [slot('story.hotel1', 'Hôtel Mama 01'), slot('story.hotel2', 'Hôtel Mama 02')] },
  { type: 'banner', kicker: 'Spring / Summer 26', title: 'New Season', tagline: 'Every piece, a statement.',
    media: [slot('story.stack1')] },
  // sản phẩm nổi bật (API sản phẩm nổi bật; chưa đủ `count` món thì thêm hàng mới về)
  { type: 'products', kicker: 'Selected pieces', title: 'Featured', count: 12 },
  { type: 'grid2', kicker: 'Chapter 04', title: 'Archive', tagline: 'Pieces that outlive the season.',
    notes: ['Four pieces from past seasons.', 'Kept, worn and worn again.'],
    media: [
      slot('story.collage1', 'Archive 01'), slot('story.collage2', 'Archive 02'),
      slot('story.collage3', 'Archive 03'), slot('story.collage4', 'Archive 04'),
    ] },
  { type: 'portrait', kicker: 'Chapter 05', title: 'Summer 26', tagline: 'Light that stays after dark.',
    media: [slot('story.overlap1', 'Summer 26 — Light that stays after dark')] },
  { type: 'banner', kicker: 'Issue 01 — Fin', title: 'Until next drop', tagline: 'Thank you for reading.',
    media: [slot('story.stack3')] },
];

