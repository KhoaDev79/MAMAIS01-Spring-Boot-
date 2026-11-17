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
 * Hiệu ứng thu phóng banner theo vị trí cuộn: khung ảnh đứng yên, ảnh bên trong đi từ `from` (lúc banner vừa vào
 * màn hình) về `to` (lúc banner rời màn hình). Gắn trực tiếp với vị trí cuộn → cuộn ngược lên là phóng lại ngay.
 */
export const BANNER_MOTION = { from: 1.14, to: 1 };
