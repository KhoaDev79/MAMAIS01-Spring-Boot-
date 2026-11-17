"use client";
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';
import { linkCls } from '@/components/home/HomeEndLinks';

const subscribeNothing = () => () => {};
const readGuestMode = () => {
  try {
    return window.location.pathname.includes('guestMode=true') || localStorage.getItem('guestMode') === 'true';
  } catch {
    return false;
  }
};

/**
 * Chân trang tối giản: 1 hàng link ngang căn giữa, cùng kiểu chữ với khối cuối trang chủ (HomeEndLinks).
 * Mạng xã hội chỉ hiện ở trang chủ, không lặp lại ở đây.
 * "Trợ giúp" dẫn tới trang /help; "Cài đặt cookie" mở hộp đồng ý cookie (Nghị định 13/2023).
 * Trang chủ không dùng footer này (tự có khối THE NEW ở cuối).
 */
const Footer = () => {
  // Chế độ khách (đọc trên trình duyệt; trên server = false như trước)
  const isGuestMode = useSyncExternalStore(subscribeNothing, readGuestMode, () => false);
  if (isGuestMode) return null;

  return (
    <footer className="bg-white px-4 pt-14 sm:pt-20 pb-0">
      <nav aria-label="Chân trang" className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-center">
        <Link href="/help" className={linkCls}>Trợ giúp</Link>
        <Link href="/contact" className={linkCls}>Liên hệ</Link>
        <Link href="/privacy#chatbot" className={linkCls}>Sử dụng AI</Link>
        <Link href="/privacy" className={linkCls}>Quyền riêng tư</Link>
        <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))} className={linkCls}>
          Cài đặt cookie
        </button>
      </nav>
    </footer>
  );
};

export default Footer;
