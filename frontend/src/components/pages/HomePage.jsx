"use client";
import { useEffect } from 'react';
import Link from 'next/link';
import { Playfair_Display } from 'next/font/google';
import { useSiteImages, isVideoUrl, videoPoster } from '@/lib/siteImages';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';

// Chữ serif cao, thanh mảnh cho tiêu đề "THE NEW" (kiểu tạp chí thời trang)
const display = Playfair_Display({ subsets: ['latin', 'vietnamese'], weight: ['400'], display: 'swap' });

const SOCIAL = [
  { label: 'TikTok', href: 'https://www.tiktok.com/@_oow.kah?_r=1&_t=ZS-97hxiIRSJ76' },
  { label: 'Instagram', href: 'https://www.instagram.com/_oow.kah?igsh=MzlwYXp3YjRhejZo&utm_source=qr' },
  { label: 'Facebook', href: 'https://www.facebook.com/minh.khoa.908020/' },
];

const linkCls = 'text-[12px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] hover:text-[#6B6B6B] transition-colors';

/**
 * Trang chủ tối giản: video / ảnh bìa toàn màn hình, bên dưới là 1 màn hình trắng kiểu tạp chí —
 * "THE NEW" (dẫn tới hàng mới) + "Cuộn xuống" + nét kẻ dọc, bản tin + mạng xã hội, các link pháp lý.
 * Trang chủ không dùng footer chung (khối này đã thay chân trang, xem SiteChrome).
 */
const HomePage = () => {
  const img = useSiteImages(); // ảnh / video do admin thay ở trang "Hình ảnh website"

  useEffect(() => {
    document.title = 'MAMAIS01';
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="bg-white">
      {/* ─── Video / ảnh bìa ─── */}
      <section className="relative h-screen overflow-hidden bg-[#111]">
        {isVideoUrl(img('home.hero')) ? (
          <video
            key={img('home.hero')}
            src={img('home.hero')}
            poster={videoPoster(img('home.hero'))}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <img src={img('home.hero')} alt="MAMAIS01" className="absolute inset-0 w-full h-full object-cover object-center" />
        )}
      </section>

      {/* ─── Màn kết: THE NEW · bản tin · mạng xã hội · pháp lý ─── */}
      <section className="min-h-screen flex flex-col items-center justify-between px-6 pt-[18vh] pb-10 text-center">
        <Link href="/shop?sort=createdAt&order=desc" className="group flex flex-col items-center" aria-label="Xem hàng mới">
          <h2 className={`${display.className} text-[44px] sm:text-[56px] leading-none tracking-[-0.01em] text-[#111] group-hover:opacity-70 transition-opacity`}>
            THE NEW
          </h2>
          <span className="mt-5 text-[12px] sm:text-[13px] uppercase tracking-[0.04em] text-[#111]">Cuộn xuống</span>
          {/* Thanh nền nhạt đứng yên, 1 đoạn đen chạy từ trên xuống dưới bên trong, lặp lại */}
          <span aria-hidden="true" className="scroll-cue relative mt-8 block h-[24vh] min-h-[120px] w-px overflow-hidden bg-[#E5E5E5]">
            <span className="absolute inset-x-0 top-0 block h-[60%] bg-[#111]" />
          </span>
          <style>{`
            .scroll-cue > span { animation: scroll-cue 1.8s cubic-bezier(0.65, 0, 0.35, 1) infinite; }
            @keyframes scroll-cue {
              0%   { transform: translateY(-100%); }
              100% { transform: translateY(170%); }
            }
            @media (prefers-reduced-motion: reduce) { .scroll-cue > span { animation: none; transform: none; } }
          `}</style>
        </Link>

        <div className="mt-16 flex flex-col items-center gap-10">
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
            <Link href="/contact" className={linkCls}>Liên hệ</Link>
          </nav>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
