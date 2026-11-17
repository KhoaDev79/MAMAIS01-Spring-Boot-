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
