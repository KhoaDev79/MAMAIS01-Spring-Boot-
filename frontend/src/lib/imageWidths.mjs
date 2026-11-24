/**
 * Các bề ngang ảnh website dùng (next.config.mjs → images.deviceSizes / imageSizes; script làm nóng ảnh;
 * backend CloudinaryMedia.WARM_WIDTHS phải khớp danh sách này).
 *
 * Ít cỡ hơn mặc định của Next (8 + 8 cỡ) → nhiều khách dùng CHUNG 1 bản ảnh đã có sẵn trên CDN Cloudinary
 * (không phải chờ Cloudinary tạo ảnh mới ~1 giây). Tối đa 2000px (không gửi ảnh gốc — lib/cloudinaryLoader.js).
 */
export const DEVICE_WIDTHS = [640, 828, 1200, 1600, 2000];
export const SMALL_WIDTHS = [128, 256, 384]; // ảnh nhỏ (thẻ, ảnh thu nhỏ trong giỏ…)
export const ALL_WIDTHS = [...SMALL_WIDTHS, ...DEVICE_WIDTHS];
