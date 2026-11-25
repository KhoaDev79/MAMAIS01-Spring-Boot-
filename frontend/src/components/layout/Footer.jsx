"use client";
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';
import { linkCls } from '@/components/home/HomeEndLinks';
import { useT } from '@/i18n/LanguageProvider';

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
  const { t } = useT();
  if (isGuestMode) return null;

  return (
    <footer className="bg-white px-4 pt-8 sm:pt-20 pb-0">
      {/* Điện thoại: 1 hàng duy nhất, không vừa thì vuốt ngang (vừa màn hình thì căn giữa). Máy tính: căn giữa, xuống dòng nếu cần. */}
      <div className="-mx-4 overflow-x-auto no-scrollbar sm:mx-0 sm:overflow-visible">
      <nav aria-label={t('footer.aria')} className="flex w-max mx-auto px-4 gap-x-5 whitespace-nowrap sm:w-auto sm:px-0 sm:flex-wrap sm:justify-center sm:gap-x-6 sm:gap-y-3 sm:whitespace-normal text-center">
        <Link href="/help" className={linkCls}>{t('footer.help')}</Link>
        <Link href="/track-order" className={`${linkCls} hidden sm:inline`}>{t('footer.track')}</Link>
        <Link href="/contact" className={linkCls}>{t('footer.contact')}</Link>
        <Link href="/privacy#chatbot" className={`${linkCls} hidden sm:inline`}>{t('footer.ai')}</Link>
        <Link href="/privacy" className={linkCls}>{t('footer.privacy')}</Link>
        <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))} className={linkCls}>
          {t('footer.cookies')}
        </button>
      </nav>
      </div>
    </footer>
  );
};

export default Footer;
