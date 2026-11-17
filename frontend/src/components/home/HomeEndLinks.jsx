"use client";
import Link from 'next/link';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';

const SOCIAL = [
  { label: 'TikTok', href: 'https://www.tiktok.com/@_oow.kah?_r=1&_t=ZS-97hxiIRSJ76' },
  { label: 'Instagram', href: 'https://www.instagram.com/_oow.kah?igsh=MzlwYXp3YjRhejZo&utm_source=qr' },
  { label: 'Facebook', href: 'https://www.facebook.com/minh.khoa.908020/' },
];
export const linkCls = 'text-[12px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] hover:text-[#6B6B6B] transition-colors';

/** Bản tin + mạng xã hội + link pháp lý — phần dưới của màn THE NEW (giống màn kết của các web thời trang lớn). */
export default function HomeEndLinks({ className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-10 text-center ${className}`}>
      <div className="flex flex-col items-center gap-3">
        <Link href="/auth" className="text-[14px] sm:text-[15px] uppercase tracking-[0.02em] text-[#111] hover:text-[#6B6B6B] transition-colors">
          Tham gia bản tin của chúng tôi
        </Link>
        <nav aria-label="Mạng xã hội" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          {SOCIAL.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className={linkCls}>{s.label}</a>
          ))}
        </nav>
      </div>
      <nav aria-label="Pháp lý" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))} className={linkCls}>
          Cài đặt cookie
        </button>
        <Link href="/privacy#chatbot" className={linkCls}>Sử dụng AI</Link>
        <Link href="/privacy" className={linkCls}>Chính sách về quyền riêng tư và cookie</Link>
        <Link href="/help" className={linkCls}>Trợ giúp</Link>
        <Link href="/contact" className={linkCls}>Liên hệ</Link>
      </nav>
    </div>
  );
}
