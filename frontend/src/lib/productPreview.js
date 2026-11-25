'use client';
import { preload } from 'react-dom';
import { getImageProps } from 'next/image';

/**
 * Mở trang sản phẩm "bấm là hiện":
 * 1. Thẻ sản phẩm (ProductCard) lúc bấm ghi nhớ tên, giá và ĐÚNG link ảnh nó đang hiện (đã nằm trong cache trình duyệt)
 *    → khung chờ tải + trang sản phẩm hiện ngay ảnh đó; bản nét tải xong thì vẽ đè lên.
 * 2. Rê chuột (máy tính) / chạm (điện thoại) vào thẻ → tải trước ảnh lớn của trang sản phẩm, ưu tiên thấp.
 * Chỉ lưu trong bộ nhớ của tab (mở thẳng link → không có, trang hiện khung chờ tải như thường).
 */

/** Cùng điều kiện với SiteImage: chỉ ảnh Cloudinary mới đi qua next/image (loader thu nhỏ trên CDN). */
const CLOUDINARY = /^https:\/\/res\.cloudinary\.com\//;

/** Ảnh chính trang sản phẩm (ZoomImage) — preloadDetailImage phải xin ĐÚNG cỡ này thì trang mới dùng lại được ảnh. */
export const DETAIL_IMAGE = { width: 1200, height: 1500, sizes: '(min-width: 1024px) 60vw, 100vw' };

const previews = new Map(); // slug (hoặc _id) trong link → { name, price, originalPrice, image, imageCount, cardSrc }

export function rememberPreview(key, data) {
  if (!key) return;
  previews.set(String(key), data);
  if (previews.size > 50) previews.delete(previews.keys().next().value); // giữ gọn: bỏ mục cũ nhất
}

export function getPreview(key) {
  return key ? previews.get(String(key)) || null : null;
}

const preloaded = new Set();

/**
 * Tải trước ảnh chính của trang sản phẩm: cùng srcset + sizes với ảnh trên trang → trình duyệt chọn đúng bản, trang
 * sản phẩm lấy thẳng từ cache. Bỏ qua khi khách bật tiết kiệm dữ liệu / mạng 2G.
 */
export function preloadDetailImage(src) {
  if (!src || preloaded.has(src) || typeof navigator === 'undefined') return;
  const c = navigator.connection;
  if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return;
  preloaded.add(src);
  // Ảnh ngoài Cloudinary (vd pos.nvncdn.com): trang hiện bằng <img src> thường (SiteImage) → tải trước đúng link gốc.
  // Không đưa qua getImageProps: loader chỉ thu nhỏ ảnh Cloudinary nên Next cảnh báo "loader does not implement width".
  if (!CLOUDINARY.test(src)) {
    preload(src, { as: 'image', fetchPriority: 'low' });
    return;
  }
  const { props } = getImageProps({ src, alt: '', ...DETAIL_IMAGE });
  preload(props.src, { as: 'image', imageSrcSet: props.srcSet, imageSizes: props.sizes, fetchPriority: 'low' });
}
