"use client";
import Link from 'next/link';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';
import { useT } from '@/i18n/LanguageProvider';
import { SOCIAL_LINKS as SOCIAL } from '@/lib/storeInfo';

export const linkCls = 'text-[10px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] hover:text-[#6B6B6B] transition-colors';

/** Bản tin + mạng xã hội + link pháp lý — phần dưới của màn THE NEW (giống màn kết của các web thời trang lớn). */
export default function HomeEndLinks({ className = '' }) {
  const { t } = useT();
  return (
    <div className={`w-full flex flex-col items-center gap-7 sm:gap-10 text-center ${className}`}>
      <div className="flex flex-col items-center gap-2 sm:gap-3">
        <Link href="/auth" className="text-[11px] sm:text-[15px] uppercase tracking-[0.02em] text-[#111] hover:text-[#6B6B6B] transition-colors">
          {t('homeEnd.newsletter')}
        </Link>
        <nav aria-label={t('homeEnd.socialAria')} className="flex flex-wrap justify-center gap-x-4 sm:gap-x-6 gap-y-2">
          {SOCIAL.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className={linkCls}>{s.label}</a>
          ))}
        </nav>
      </div>
      <nav aria-label={t('homeEnd.legalAria')} className="flex justify-center gap-x-3 whitespace-nowrap [&>*]:tracking-normal sm:flex-wrap sm:justify-center sm:gap-x-6 sm:gap-y-2 sm:whitespace-normal sm:[&>*]:tracking-[0.02em]">
        <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))} className={linkCls}>
          {t('homeEnd.cookies')}
        </button>
        <Link href="/privacy#chatbot" className={`${linkCls} hidden sm:inline`}>{t('homeEnd.ai')}</Link>
        <Link href="/privacy" className={linkCls}>
          {/* Điện thoại: tên ngắn cho gọn 1 hàng */}
          <span className="sm:hidden">{t('homeEnd.privacyShort')}</span>
          <span className="hidden sm:inline">{t('homeEnd.privacy')}</span>
        </Link>
        <Link href="/help" className={linkCls}>{t('homeEnd.help')}</Link>
        <Link href="/contact" className={linkCls}>{t('homeEnd.contact')}</Link>
      </nav>
    </div>
  );
}
