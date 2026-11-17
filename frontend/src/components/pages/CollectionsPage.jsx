"use client";
import Link from 'next/link';
import { useCollections, useCollectionsLoaded } from '@/lib/collections';
import CollectionSpread, { num } from '@/components/collection/CollectionSpread';
import { useT } from '@/i18n/LanguageProvider';

/**
 * Thứ tự bố cục: 9 kiểu khác nhau cho 12 bộ sưu tập đầu tiên (không lặp); nhiều hơn thì quay vòng.
 * Xen kẽ tràn ngang · nằm trong lề · dải xám để trang có nhịp.
 */
const RHYTHM = [
  { variant: 'split', take: 1 }, { variant: 'trio', take: 3 }, { variant: 'cinema', take: 1 },
  { variant: 'mosaic', take: 1 }, { variant: 'pair', take: 2 }, { variant: 'poster', take: 1 },
  { variant: 'collage', take: 1 }, { variant: 'vertical', take: 1 }, { variant: 'center', take: 1 },
];

function toSpreads(list) {
  const out = [];
  let i = 0; let r = 0;
  while (i < list.length) {
    const { variant, take } = RHYTHM[r % RHYTHM.length];
    const items = list.slice(i, i + take);
    // cuối danh sách không đủ món cho kiểu nhiều thẻ → khối 2 thẻ / 1 khối chia đôi cho trọn
    const v = items.length === take ? variant : items.length === 2 ? 'pair' : 'split';
    out.push({ variant: v, items, start: i });
    i += items.length; r += 1;
  }
  return out;
}

/**
 * Tất cả bộ sưu tập — kiểu tạp chí tối giản, chỉ tông trung tính: cột mục lục dọc dính bên trái, bên phải là các phần
 * xen kẽ tràn ngang / nằm trong lề với 9 kiểu bố cục (CollectionSpread). Dữ liệu: useCollections.
 */
export default function CollectionsPage() {
  const collections = useCollections();
  const loaded = useCollectionsLoaded();
  const { t } = useT();
  const spreads = toSpreads(collections);
  const navItem = 'flex items-baseline gap-2 text-[11px] sm:text-[12px] uppercase tracking-[0.06em]';

  return (
    <div className="min-h-screen bg-white pt-20 sm:pt-24 lg:grid lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)]">
      {/* ── Mục lục dọc (máy tính: cột trái dính theo khi cuộn; điện thoại: đầu trang) ── */}
      <aside className="px-4 sm:px-8 lg:pl-8 lg:pr-4 pb-8 lg:pb-0">
        <div className="lg:sticky lg:top-24 flex flex-col gap-2">
          <h1 className={`${navItem} font-semibold text-[#111]`}><span className="font-normal tabular-nums">|01|</span> {t('collections.pageTitle')}</h1>
          <Link href="/shop" className={`${navItem} text-[#111] hover:opacity-60 transition-opacity`}><span className="tabular-nums">|02|</span> {t('collections.allProducts')}</Link>
          {collections.length > 0 && (
            <nav aria-label={t('collections.indexAria')} className="mt-6 lg:mt-10 flex flex-wrap lg:flex-col gap-x-5 gap-y-1.5">
              {collections.map((c, i) => (
                <a key={c._id} href={`#c-${c._id}`} className="text-[11px] uppercase tracking-[0.06em] text-[#8A8A8A] hover:text-[#111] transition-colors">
                  <span className="tabular-nums mr-1.5">{num(i)}</span>{c.title}
                </a>
              ))}
            </nav>
          )}
        </div>
      </aside>

      {/* ── Các phần: xen kẽ tràn ngang (tới sát mép phải) và nằm trong lề ── */}
      <div className="min-w-0 pb-24">
        {!loaded ? (
          <div className="grid lg:grid-cols-2">
            <div className="h-[70vh] bg-[#F6F6F4] animate-pulse" />
            <div className="h-[70vh] bg-[#EEEEEB] animate-pulse" />
          </div>
        ) : collections.length === 0 ? (
          <p className="px-4 sm:px-8 lg:px-12 py-20 text-[13px] text-[#6B6B6B]">
            {t('collections.none')} <Link href="/shop" className="underline underline-offset-4 text-[#111]">{t('collections.viewAllProducts')}</Link>
          </p>
        ) : (
          // các khối cách nhau 1 khoảng trắng → mỗi khối nền tách riêng, không dính vào nhau
          <div className="flex flex-col gap-4 sm:gap-6 lg:gap-8">
            {spreads.map((s) => <CollectionSpread key={s.items[0]._id} {...s} />)}
          </div>
        )}
      </div>
    </div>
  );
}
