"use client";

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { track, getConsent, setConsent, CONSENT_EVENT } from '@/lib/tracking/tracker';

// Đọc lựa chọn đồng ý từ localStorage mà không gây lệch dữ liệu giữa server và trình duyệt
const subscribe = (callback) => {
  window.addEventListener(CONSENT_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(CONSENT_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
};
const getServerSnapshot = () => 'server';

/** Ghi page_view khi chuyển trang và hiển thị banner xin đồng ý. Đặt 1 lần trong layout gốc. */
export default function TrackingProvider() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribe, getConsent, getServerSnapshot);

  useEffect(() => {
    if (consent === 'granted') track('page_view');
  }, [pathname, consent]);

  // Chưa chọn (null) thì hiện banner; 'server' là lúc render trên server, chưa hiện.
  // Trang quản trị không cần banner (không ghi tracking ở đó).
  if (consent !== null || pathname.startsWith('/admin')) return null;

  return (
    <div
      role="dialog"
      aria-label="Đồng ý thu thập dữ liệu"
      className="fixed bottom-4 left-4 right-20 sm:right-auto sm:max-w-sm z-[9998] bg-white text-black border border-[#E5E5E5] rounded-xl shadow-xl p-4"
    >
      <p className="text-xs leading-relaxed text-gray-700">
        MAMAIS01 thu thập dữ liệu hành vi <strong>ẩn danh</strong> (trang đã xem, sản phẩm đã thêm vào giỏ...)
        để cải thiện trải nghiệm mua sắm. Không thu thập nội dung tin nhắn, thông tin giao hàng hay thanh toán.
      </p>
      <div className="flex gap-2 mt-3">
        <button
          onClick={() => setConsent('granted')}
          className="flex-1 bg-[#111] text-white text-xs font-semibold py-2 rounded-md hover:bg-gray-800 transition-colors"
        >
          Đồng ý
        </button>
        <button
          onClick={() => setConsent('denied')}
          className="flex-1 border border-[#E5E5E5] text-xs font-semibold py-2 rounded-md hover:border-[#111] transition-colors"
        >
          Từ chối
        </button>
      </div>
    </div>
  );
}
