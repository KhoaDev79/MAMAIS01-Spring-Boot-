"use client";
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Hạn chế lưu ảnh / video trên cửa hàng (không chặn được tuyệt đối — chụp màn hình / DevTools vẫn lấy được):
 * - chuột phải lên ảnh / video → không hiện menu "Lưu ảnh thành…" (chuột phải chỗ khác vẫn bình thường: copy chữ,
 *   mở link sang tab mới…);
 * - không kéo ảnh ra màn hình máy tính / sang tab khác;
 * - điện thoại: không hiện menu "Lưu hình ảnh" khi giữ lâu (CSS -webkit-touch-callout ở globals.css, lớp .protect-media).
 * Trang quản trị (/admin) không áp dụng — admin cần thao tác với ảnh.
 * Ảnh khách nhận là bản đã thu nhỏ (tối đa 2000px, không phải ảnh gốc) — xem lib/cloudinaryLoader.js.
 */
export default function ImageProtection() {
  const pathname = usePathname();
  const active = !pathname.startsWith('/admin');

  useEffect(() => {
    if (!active) return undefined;
    const isMedia = (t) => t instanceof Element && t.closest('img, video, picture');
    const block = (e) => { if (isMedia(e.target)) e.preventDefault(); };
    document.addEventListener('contextmenu', block);
    document.addEventListener('dragstart', block);
    document.documentElement.classList.add('protect-media');
    return () => {
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('dragstart', block);
      document.documentElement.classList.remove('protect-media');
    };
  }, [active]);

  return null;
}
