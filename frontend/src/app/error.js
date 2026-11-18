"use client";
import { useEffect } from 'react';
import Link from 'next/link';
import { useT } from '@/i18n/LanguageProvider';

/**
 * Trang báo lỗi khi 1 trang gặp sự cố lúc chạy (thay màn hình lỗi mặc định của Next.js).
 * Header / footer vẫn giữ nguyên; "Thử lại" vẽ lại trang mà không tải lại cả website.
 */
export default function Error({ error, reset }) {
  const { t } = useT();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="min-h-[78vh] bg-white flex flex-col items-center justify-center px-6 pt-28 pb-20 text-center">
      <h1 className="text-[18px] sm:text-[22px] uppercase tracking-[0.02em] text-[#111]">{t('errorPage.title')}</h1>
      <p className="mt-4 max-w-[420px] text-[13px] sm:text-[14px] leading-relaxed text-[#5A5A5A]">{t('errorPage.text')}</p>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
        <button type="button" onClick={() => reset()}
          className="inline-flex items-center h-11 px-8 bg-[#111] text-white text-[12px] uppercase tracking-[0.04em] hover:bg-[#333] transition-colors">
          {t('errorPage.retry')}
        </button>
        <Link href="/" className="text-[12px] uppercase tracking-[0.04em] text-[#111] underline underline-offset-4 hover:text-[#5A5A5A]">
          {t('errorPage.home')}
        </Link>
      </div>
    </section>
  );
}
