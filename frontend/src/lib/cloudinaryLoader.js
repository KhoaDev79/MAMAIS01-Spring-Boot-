'use client';

/**
 * Loader ảnh của next/image (next.config.mjs → images.loaderFile): ảnh Cloudinary được thu nhỏ / đổi định dạng NGAY
 * TRÊN CDN của Cloudinary, không đi qua server Next.js nữa.
 *
 * Trước: Cloudinary đã nén (f_auto,q_auto) → server Next tải về, nén LẦN 2 (chất lượng 75) → ảnh mờ hơn, server tốn CPU,
 * ảnh đầu tiên chậm (phải chờ server xử lý). Giờ: trình duyệt lấy thẳng từ CDN gần nhất, nén 1 lần, đúng bề ngang cần.
 *
 * - f_webp (định dạng CỐ ĐỊNH, không dùng f_auto): với f_auto Cloudinary trả `Cache-Control: private, max-age=300` +
 *   `Vary: Accept, User-Agent` → trình duyệt chỉ nhớ ảnh 5 phút và CDN lưu riêng cho từng phiên bản trình duyệt (bản đã
 *   tạo sẵn không dùng được, ảnh JPEG XL mới tạo mất ~2 giây). Định dạng cố định → `public, immutable, max-age=30 ngày`,
 *   1 bản dùng chung cho mọi trình duyệt. WebP: mọi trình duyệt đang dùng đều hỗ trợ, nhẹ hơn JPEG ~25%.
 * - q_auto:good (mặc định) — cân bằng nét / nhẹ; quality ≥ 90 → q_auto:best (ảnh phóng to ở trang sản phẩm).
 * - w_{width},c_limit: đúng bề ngang next/image chọn theo `sizes`; c_limit = không phóng to quá ảnh gốc (không vỡ).
 * - Tối đa 2000px: khách không bao giờ nhận ảnh gốc độ phân giải cao (ảnh chụp ~3500px) — đủ nét để xem (kể cả phóng
 *   ×2.5 ở trang sản phẩm, màn hình retina) nhưng không đủ để in / làm catalogue nếu bị lấy ảnh.
 * Ảnh nguồn khác (không phải Cloudinary) → giữ nguyên link.
 */
const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
const TRANSFORM = /^[a-z]{1,4}_[^,/]+(,[a-z]{1,4}_[^,/]+)*$/; // vd "f_auto,q_auto"
const VERSION = /^v\d+$/;
const MAX_WIDTH = 2000;

/** Bỏ các đoạn biến đổi sẵn có trong link (vd f_auto,q_auto/), giữ phiên bản + đường dẫn ảnh. */
function stripTransforms(rest) {
  const parts = rest.split('/');
  const v = parts.findIndex((p) => VERSION.test(p));
  if (v >= 0) return parts.slice(v).join('/');
  let i = 0;
  while (i < parts.length - 1 && TRANSFORM.test(parts[i])) i++;
  return parts.slice(i).join('/');
}

export default function cloudinaryLoader({ src, width, quality }) {
  const m = CLOUDINARY.exec(src);
  if (!m) return src;
  const q = quality && quality >= 90 ? 'q_auto:best' : 'q_auto:good';
  return `${m[1]}f_webp,${q},w_${Math.min(width, MAX_WIDTH)},c_limit/${stripTransforms(m[2])}`;
}
