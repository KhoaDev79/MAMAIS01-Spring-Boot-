"use client";

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { track, getConsent, CONSENT_EVENT } from '@/lib/tracking/tracker';
import CookieConsent from './CookieConsent';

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

/** Ghi page_view khi chuyển trang và hiển thị banner cookie (xin đồng ý). Đặt 1 lần trong layout gốc. */
export default function TrackingProvider() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribe, getConsent, getServerSnapshot);

  useEffect(() => {
    if (consent === 'granted') track('page_view');
  }, [pathname, consent]);

  // Trang quản trị không ghi tracking và không cần banner.
  if (consent === 'server' || pathname.startsWith('/admin')) return null;

  // Chưa chọn (null) → hiện banner; hộp "Cài đặt cookie" mở được cả khi đã chọn (link ở footer)
  return <CookieConsent showBanner={consent === null} consent={consent} />;
}
