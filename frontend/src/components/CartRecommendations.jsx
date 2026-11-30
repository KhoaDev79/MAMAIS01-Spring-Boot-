"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import useCart from '@/hooks/useCart';
import useCartRecommendations from '@/hooks/useCartRecommendations';
import { track } from '@/lib/tracking/tracker';
import { useT } from '@/i18n/LanguageProvider';
import ProductCard from '@/components/ProductCard';

const TITLE = 'text-[10px] sm:text-[11px] uppercase tracking-[0.04em] font-medium text-[#111]';
// Trang thanh toán: mỗi thẻ ~30% bề rộng khung → thấy 3 thẻ trọn + 1 phần thẻ thứ 4 (gợi ý "còn nữa, lướt sang");
// ảnh nhỏ gọn (~100px trên điện thoại), không lấn át danh sách hàng và nút đặt hàng
const STRIP_ITEM = 'shrink-0 snap-start w-[30%]';
// Lưới trong giỏ hàng: điện thoại 3 ô/dòng (ảnh ~105px), từ tablet 4 ô/dòng
const GRID = 'grid grid-cols-3 sm:grid-cols-4 gap-x-2 gap-y-4';

/**
 * "Có thể bạn cũng thích" — gợi ý theo giỏ hàng (server chọn: xem CartRecommendationService).
 * Cả 2 nơi dùng ĐÚNG thẻ sản phẩm của trang Shop (nền studio, ảnh hiện trọn, nút "+" thêm nhanh chọn size trên ảnh):
 *  - placement="cart": lưới trong giỏ hàng — 3 ô/dòng trên điện thoại, 4 ô/dòng từ tablet.
 *  - placement="checkout": dải lướt ngang trong khung tóm tắt đơn, có nút ‹ › (máy tính) và lớp mờ ở mép phải.
 * Đo hiệu quả: rec_impression (khối hiện trên màn hình), rec_click (mở sản phẩm), add_to_cart source=<placement>_recs.
 */
export default function CartRecommendations({ placement = 'cart', onNavigate }) {
  const { t } = useT();
  const { items } = useCart();
  const checkout = placement === 'checkout';
  // trang thanh toán: 6 (lướt ngang) · giỏ có hàng: 1 dòng 4 ô · giỏ trống: 2 dòng (8 ô)
  const limit = checkout ? 6 : items.length === 0 ? 8 : 4;
  const { products, strategy, refilling } = useCartRecommendations(items, { limit });
  const ref = useRef(null);
  const seen = useRef('');
  const titleId = `${placement}-recs-title`;
  const title = checkout ? t('recs.checkoutTitle') : t('recs.cartTitle');

  // Ghi "đã hiển thị" 1 lần cho mỗi bộ gợi ý, khi khối thật sự vào màn hình
  const shownKey = products.map((p) => p._id).join(',');
  useEffect(() => {
    if (!shownKey || !ref.current || seen.current === shownKey) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.current = shownKey;
      track('rec_impression', { placement, strategy, productIds: shownKey, count: products.length });
      io.disconnect();
    }, { threshold: 0.5 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [shownKey, placement, strategy, products.length]);

  const onOpen = (p, index) => {
    track('rec_click', { placement, strategy, productId: p._id, position: index + 1 });
    onNavigate?.();
  };

  // Đang lấy gợi ý mới (vừa thêm món gợi ý cuối cùng): giữ chỗ bằng ô xám cùng kích thước → phần bên dưới không giật
  if (refilling) {
    const cells = checkout ? 4 : 3;
    return (
      <section aria-busy="true" aria-labelledby={titleId} className={checkout ? 'mb-6 pb-6 border-b border-[#E5E5E5]' : 'px-4 sm:px-6 pt-6 pb-5'}>
        <h3 id={titleId} className={`${TITLE} mb-3`}>{title}</h3>
        <div className={checkout ? 'flex gap-2.5 overflow-hidden' : GRID}>
          {Array.from({ length: cells }, (_, i) => (
            <div key={i} className={checkout ? STRIP_ITEM : ''}>
              <div className="aspect-[4/5] bg-[#F2F2F2] animate-pulse" />
              <div className="mt-2 h-2.5 w-4/5 bg-[#F2F2F2] animate-pulse" />
              <div className="mt-1.5 h-2.5 w-1/2 bg-[#F2F2F2] animate-pulse" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (products.length === 0) return null;

  const card = (p, i, sizes) => (
    <ProductCard product={p} tone="studio" fit="contain" compact imageSizes={sizes}
      source={`${placement}_recs`} onNavigate={() => onOpen(p, i)} />
  );

  const fullRows = Math.max(3, Math.floor(products.length / 3) * 3); // số món hiện trên điện thoại

  if (checkout) {
    return (
      <CheckoutStrip sectionRef={ref} titleId={titleId} title={title} t={t}>
        {products.map((p, i) => (
          <li key={p._id} className={STRIP_ITEM}>{card(p, i, '(min-width: 1024px) 110px, 30vw')}</li>
        ))}
      </CheckoutStrip>
    );
  }

  return (
    <section ref={ref} aria-labelledby={titleId} className="px-4 sm:px-6 pt-6 pb-5">
      <h3 id={titleId} className={`${TITLE} mb-3`}>{title}</h3>
      <ul className={GRID}>
        {products.map((p, i) => (
          // điện thoại 3 ô/dòng: ẩn món lẻ ở dòng cuối (4 → 3, 8 → 6) để các dòng luôn đủ ô
          <li key={p._id} className={`min-w-0 ${i >= fullRows ? 'hidden sm:block' : ''}`}>{card(p, i, '(min-width: 640px) 110px, 32vw')}</li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Dải lướt ngang ở trang thanh toán: tiêu đề + nút ‹ › bên phải (ẩn trên điện thoại — vuốt bằng tay), lớp mờ ở mép
 * phải khi còn thẻ phía sau, tách khỏi ô mã giảm giá bằng 1 đường kẻ mảnh.
 */
function CheckoutStrip({ sectionRef, titleId, title, t, children }) {
  const scroller = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);

  useEffect(() => {
    update();
    const el = scroller.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, children]);

  const go = (dir) => {
    const el = scroller.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' });
  };

  // mũi tên trơn (không khung), mờ khi tới đầu / cuối dải
  const arrow = 'h-7 w-6 flex items-center justify-center text-[#111] transition-opacity hover:opacity-50 disabled:opacity-20 disabled:hover:opacity-20 disabled:cursor-default';
  const scrollable = !(edge.start && edge.end);

  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="mb-6 pb-6 border-b border-[#E5E5E5]">
      <div className="flex items-center justify-between mb-3">
        <h3 id={titleId} className={TITLE}>{title}</h3>
        {scrollable && (
          <div className="hidden sm:flex gap-1">
            <button type="button" onClick={() => go(-1)} disabled={edge.start} aria-label={t('recs.prev')} className={arrow}>
              <ChevronLeft size={16} strokeWidth={1.25} />
            </button>
            <button type="button" onClick={() => go(1)} disabled={edge.end} aria-label={t('recs.next')} className={arrow}>
              <ChevronRight size={16} strokeWidth={1.25} />
            </button>
          </div>
        )}
      </div>
      <div className="relative">
        <ul ref={scroller} onScroll={update} className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory">
          {children}
        </ul>
        {/* còn thẻ phía sau → mép phải mờ dần thay vì cắt ngang thẻ */}
        <div aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent transition-opacity duration-200 ${edge.end ? 'opacity-0' : 'opacity-100'}`} />
      </div>
    </section>
  );
}
