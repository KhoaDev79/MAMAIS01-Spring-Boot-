"use client";
import Link from 'next/link';
import { useCollections, useCollectionsLoaded } from '@/lib/collections';
import CollectionGrid, { num } from '@/components/collection/CollectionSpread';
import { useT } from '@/i18n/LanguageProvider';
import { storyMono } from '@/components/home/fonts';

/**
 * Tất cả bộ sưu tập: cột mục lục dọc dính bên trái; bên phải là lưới 2 cột ghép sát nhau, mỗi bộ sưu tập 1 ảnh lớn
 * (phong cách trang The New — CollectionGrid). Dữ liệu: useCollections.
 */
export default function CollectionsPage() {
  const collections = useCollections();
  const loaded = useCollectionsLoaded();
  const { t } = useT();
  const navItem = 'flex items-baseline gap-2 text-[11px] sm:text-[12px] uppercase tracking-[0.06em]';

  return (
    <div className="min-h-screen bg-white pt-20 sm:pt-24 lg:grid lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)]">
      {/* ── Mục lục dọc (máy tính: cột trái dính theo khi cuộn; điện thoại: chỉ |01| |02| — tên bộ sưu tập đã in trên ảnh) ── */}
      <aside className="px-4 sm:px-8 lg:pl-8 lg:pr-4 pb-6 sm:pb-8 lg:pb-0">
        {/* điện thoại: |01| bên trái, |02| bên phải trên 1 hàng; từ sm: xếp dọc như cũ */}
        <div className="lg:sticky lg:top-24 flex flex-row items-baseline justify-between sm:flex-col sm:items-stretch sm:justify-start gap-2">
          <h1 className={`${navItem} font-semibold text-[#111]`}><span className="font-normal tabular-nums">|01|</span> {t('collections.pageTitle')}</h1>
          <Link href="/shop" className={`${navItem} text-[#111] hover:opacity-60 transition-opacity`}><span className="tabular-nums">|02|</span> {t('collections.allProducts')}</Link>
          {collections.length > 0 && (
            <nav aria-label={t('collections.indexAria')} className="hidden sm:flex mt-6 lg:mt-10 flex-wrap lg:flex-col gap-x-5 gap-y-1.5">
              {collections.map((c, i) => (
                <a key={c._id} href={`#c-${c._id}`} className="text-[11px] uppercase tracking-[0.06em] text-[#8A8A8A] hover:text-[#111] transition-colors">
                  <span className="tabular-nums mr-1.5">{num(i)}</span>{c.title}
                </a>
              ))}
            </nav>
          )}
        </div>
      </aside>

      {/* ── Lưới 2 cột ghép sát nhau tới mép phải: mỗi bộ sưu tập 1 ảnh lớn ── */}
      <div className={`${storyMono.className} min-w-0 pb-24 text-[#111] antialiased`}>
        {!loaded ? (
          <div className="grid grid-cols-2">
            <div className="aspect-[2/3] bg-[#EFEDE9] animate-pulse" />
            <div className="aspect-[2/3] bg-[#F4F3F0] animate-pulse" />
          </div>
        ) : collections.length === 0 ? (
          <p className="px-4 sm:px-8 lg:px-12 py-20 text-[12px] sm:text-[13px] text-[#6B6B6B]">
            {t('collections.none')} <Link href="/shop" className="underline underline-offset-4 text-[#111]">{t('collections.viewAllProducts')}</Link>
          </p>
        ) : (
          <CollectionGrid collections={collections} />
        )}
      </div>
    </div>
  );
}
