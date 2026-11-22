import Link from 'next/link';
import { getServerLang } from '@/i18n/server';
import { translate } from '@/i18n/translate';

export async function generateMetadata() {
  const lang = await getServerLang();
  return { title: `${translate(lang, 'notFound.title')} — MAMAÉ Atelier` };
}

/** Trang 404 của toàn website (link hỏng, sản phẩm đã gỡ…): tối giản, đúng ngôn ngữ đang chọn, có lối quay lại. */
export default async function NotFound() {
  const lang = await getServerLang();
  const t = (k) => translate(lang, k);
  return (
    <section className="min-h-[78vh] bg-white flex flex-col items-center justify-center px-6 pt-28 pb-20 text-center">
      <p className="text-[11px] uppercase tracking-[0.2em] text-[#8A8A8A] tabular-nums">{t('notFound.code')}</p>
      <h1 className="mt-5 text-[18px] sm:text-[22px] uppercase tracking-[0.02em] text-[#111]">{t('notFound.title')}</h1>
      <p className="mt-4 max-w-[420px] text-[13px] sm:text-[14px] leading-relaxed text-[#5A5A5A]">{t('notFound.text')}</p>
      <Link href="/" className="mt-10 inline-flex items-center h-11 px-8 bg-[#111] text-white text-[12px] uppercase tracking-[0.04em] hover:bg-[#333] transition-colors">
        {t('notFound.home')}
      </Link>
      <div className="mt-6 flex gap-6 text-[12px] uppercase tracking-[0.04em]">
        <Link href="/shop" className="text-[#111] underline underline-offset-4 hover:text-[#5A5A5A]">{t('notFound.shop')}</Link>
        <Link href="/help" className="text-[#111] underline underline-offset-4 hover:text-[#5A5A5A]">{t('notFound.help')}</Link>
      </div>
    </section>
  );
}
