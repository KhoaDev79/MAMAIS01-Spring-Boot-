"use client";
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { useT } from '@/i18n/LanguageProvider';

/**
 * Dải sản phẩm cuộn ngang (kiểu "You may also like" của các web thời trang):
 * máy tính 4 món / màn hình kèm nút ‹ ›, điện thoại 2 món, vuốt để xem tiếp (snap từng món).
 */
export default function ProductRail({ title, note, products }) {
  const { t } = useT();
  const ref = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };

  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [products]);

  const scrollBy = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  };

  if (!products?.length) return null;

  // Mũi tên trơn (không khung) ngang hàng tiêu đề, không đè lên ảnh sản phẩm; hết hướng thì mờ đi
  const arrow = 'h-9 w-9 flex items-center justify-center text-[#111] hover:opacity-60 transition-opacity disabled:opacity-20 disabled:cursor-default';
  const hasMore = !(edge.start && edge.end);

  return (
    <section className="mt-10 pt-6 sm:mt-16 sm:pt-16">
      <div className="relative mb-4 sm:mb-6 lg:mb-8 min-h-9 flex items-center">
        <h2 className="text-[11px] sm:text-xs font-normal uppercase tracking-normal">{title}</h2>
        {note && <p className="mt-2 text-[10px] sm:text-[11px] text-[#6B6B6B]">{note}</p>}
        {hasMore && (
          <div className="hidden lg:flex absolute right-0 top-1/2 -translate-y-1/2 items-center gap-1">
            <button type="button" aria-label={t('rail.prev')} onClick={() => scrollBy(-1)} disabled={edge.start} className={arrow}>
              <ChevronLeft size={20} strokeWidth={1.25} />
            </button>
            <button type="button" aria-label={t('rail.next')} onClick={() => scrollBy(1)} disabled={edge.end} className={arrow}>
              <ChevronRight size={20} strokeWidth={1.25} />
            </button>
          </div>
        )}
      </div>
      <div>
        <div
          ref={ref}
          onScroll={update}
          className="flex gap-4 lg:gap-8 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth"
        >
          {products.map((p) => (
            <div key={p._id} className="snap-start shrink-0 w-[calc((100%-16px)/2)] lg:w-[calc((100%-96px)/4)]">
              {/* hiện trọn ảnh như trang Shop (không phóng + cắt viền) */}
              <ProductCard product={p} fit="contain" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
