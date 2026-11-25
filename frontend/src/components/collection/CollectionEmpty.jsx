"use client";
import Link from 'next/link';
import { useT } from '@/i18n/LanguageProvider';
import { collectionHref } from '@/lib/collections';

/**
 * Không có sản phẩm nào để hiện. Đang xem bộ sưu tập (không bật bộ lọc nào khác): mời xem tất cả sản phẩm và các bộ
 * sưu tập khác. Còn lại (tìm kiếm / bộ lọc): gợi ý xóa bộ lọc.
 */
export default function CollectionEmpty({ inCollection, searchTerm, others = [], onClear }) {
  const { t } = useT();
  const link = 'text-[12px] uppercase tracking-[0.08em] text-[#111] underline underline-offset-4 hover:text-[#6B6B6B] transition-colors';
  return (
    <div className="px-4 sm:px-8 lg:px-12 py-24 sm:py-32 text-center">
      <p className="text-[12px] sm:text-[14px] uppercase tracking-[0.06em] text-[#111]">
        {inCollection ? t('collections.emptyTitle') : t('collections.noResultsTitle')}
      </p>
      <p className="mt-3 text-[12px] sm:text-[13px] text-[#6B6B6B] max-w-[52ch] mx-auto">
        {inCollection
          ? t('collections.emptyText')
          : searchTerm
            ? t('collections.noResultsSearch', { q: searchTerm })
            : t('collections.noResultsFilter')}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-3">
        {inCollection
          ? <Link href="/shop" className={link}>{t('collections.viewAllProducts')}</Link>
          : <button type="button" onClick={onClear} className={link}>{t('collections.clearFilters')}</button>}
        {inCollection && <Link href="/collections" className={link}>{t('collections.allCollections')}</Link>}
      </div>
      {inCollection && others.length > 0 && (
        <nav aria-label={t('collections.others')} className="mt-12 flex flex-wrap justify-center gap-x-6 gap-y-2">
          {others.slice(0, 6).map((c) => (
            <Link key={c._id} href={collectionHref(c)} className="text-[11px] uppercase tracking-[0.08em] text-[#6B6B6B] hover:text-[#111] transition-colors">
              {c.title}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
