'use client';
import { useLayoutEffect } from 'react';

/**
 * Nhảy thẳng lên đầu trang NGAY khi được vẽ (trước khi trình duyệt hiện khung hình) — đặt trong loading.js.
 * Lý do: Next.js chỉ tự cuộn khi phần trang mới nằm NGOÀI màn hình; khung xương cao ≥ 1 màn hình nên Next bỏ qua →
 * bấm sản phẩm khi đang cuộn giữa cửa hàng thì khung xương hiện ở vị trí cuộn cũ (thấy đáy trắng), dữ liệu về mới trượt lên.
 * behavior 'instant': html đang scroll-behavior: smooth.
 */
export default function ScrollToTop() {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  return null;
}
