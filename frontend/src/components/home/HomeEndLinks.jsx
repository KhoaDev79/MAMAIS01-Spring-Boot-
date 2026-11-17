"use client";
import Link from 'next/link';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';
import { useT } from '@/i18n/LanguageProvider';

const SOCIAL = [
  { label: 'TikTok', href: 'https://www.tiktok.com/@_oow.kah?_r=1&_t=ZS-97hxiIRSJ76' },
  { label: 'Instagram', href: 'https://www.instagram.com/_oow.kah?igsh=MzlwYXp3YjRhejZo&utm_source=qr' },
  { label: 'Facebook', href: 'https://www.facebook.com/minh.khoa.908020/' },
];
export const linkCls = 'text-[12px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] hover:text-[#6B6B6B] transition-colors';

/** Bản tin + mạng xã hội + link pháp lý — phần dưới của màn THE NEW (giống màn kết của các web thời trang lớn). */
export default function HomeEndLinks({ className = '' }) {
  const { t } = useT();
  return (
    <div className={`flex flex-col items-center gap-10 text-center ${className}`}>
      <div className="flex flex-col items-center gap-3">
        <Link href="/auth" className="text-[14px] sm:text-[15px] uppercase tracking-[0.02em] text-[#111] hover:text-[#6B6B6B] transition-colors">
          {t('homeEnd.newsletter')}
        </Link>
        <nav aria-label={t('homeEnd.socialAria')} className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          {SOCIAL.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className={linkCls}>{s.label}</a>
          ))}
        </nav>
      </div>
      <nav aria-label={t('homeEnd.legalAria')} className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))} className={linkCls}>
          {t('homeEnd.cookies')}
        </button>
        <Link href="/privacy#chatbot" className={linkCls}>{t('homeEnd.ai')}</Link>
        <Link href="/privacy" className={linkCls}>{t('homeEnd.privacy')}</Link>
        <Link href="/help" className={linkCls}>{t('homeEnd.help')}</Link>
        <Link href="/contact" className={linkCls}>{t('homeEnd.contact')}</Link>
      </nav>
    </div>
  );
}
