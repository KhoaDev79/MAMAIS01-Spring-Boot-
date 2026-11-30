"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Plus, X } from 'lucide-react';
import useCart from '@/hooks/useCart';
import useCartRecommendations from '@/hooks/useCartRecommendations';
import { cartPromoFields } from '@/utils/cartPricing';
import { formatVND } from '@/utils/formatCurrency';
import { track } from '@/lib/tracking/tracker';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';
import ProductCard from '@/components/ProductCard';

const SIZE_ORDER = { S: 1, M: 2, L: 3, XL: 4, XXL: 5 };
const sortedVariants = (p) => [...(p.variants || [])].sort((a, b) => (SIZE_ORDER[a.size] || 99) - (SIZE_ORDER[b.size] || 99));
const stockOf = (v) => Number(v.stock) || 0;
const isOneSize = (p, variants) => p.hasSizes === false || (variants.length === 1 && variants[0].size === 'ONE SIZE');

/**
 * "Hoàn thiện set đồ" — gợi ý món phối được với đồ trong giỏ (server chọn: xem CartRecommendationService).
 *  - placement="cart": lưới 4 ô (thẻ sản phẩm kiểu trang Shop) trong giỏ hàng — cả khi giỏ đang trống.
 *  - placement="checkout": dải thẻ vuốt ngang trong khung tóm tắt đơn, 6 món.
 * Thêm ngay tại chỗ: món 1 size thêm luôn; món nhiều size → hiện các ô size để chọn (size hết hàng bị gạch).
 * Đo hiệu quả: rec_impression (khối hiện trên màn hình), rec_click (mở sản phẩm), add_to_cart source=<placement>_recs.
 */
export default function CartRecommendations({ placement = 'cart', onNavigate }) {
  const { t } = useT();
  const { items, addToCart } = useCart();
  // trang thanh toán: 6 (lướt ngang) · giỏ có hàng: 1 dòng 4 ô · giỏ trống: 2 dòng (8 ô) — gợi ý thay cho danh sách hàng
  const limit = placement === 'checkout' ? 6 : items.length === 0 ? 8 : 4;
  const { products, strategy, refilling } = useCartRecommendations(items, { limit });
  const [picking, setPicking] = useState(null); // id sản phẩm đang mở bảng chọn size
  const ref = useRef(null);
  const seen = useRef('');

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

  const checkout = placement === 'checkout';
  const titleId = `${placement}-recs-title`;

  // Đang lấy gợi ý mới (vừa thêm món gợi ý cuối cùng): giữ chỗ bằng các ô xám, cùng kích thước ô thật
  if (refilling) {
    const cells = checkout ? 4 : Math.min(limit, 4);
    return (
      <section aria-busy="true" aria-labelledby={titleId} className={checkout ? 'mb-6 pt-1' : 'px-4 sm:px-6 pt-6 pb-5'}>
        <h3 id={titleId} className="text-[10px] sm:text-[11px] uppercase tracking-[0.04em] font-medium text-[#111] mb-3">
          {checkout ? t('recs.checkoutTitle') : t('recs.cartTitle')}
        </h3>
        <div className={checkout ? 'flex gap-3 overflow-hidden' : 'grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-4'}>
          {Array.from({ length: cells }, (_, i) => (
            <div key={i} className={checkout ? 'w-24 shrink-0' : ''}>
              <div className={`${checkout ? 'aspect-square' : 'aspect-[4/5]'} bg-[#F2F2F2] animate-pulse`} />
              <div className="mt-2 h-2.5 w-4/5 bg-[#F2F2F2] animate-pulse" />
              <div className="mt-1.5 h-2.5 w-1/2 bg-[#F2F2F2] animate-pulse" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (products.length === 0) return null;

  const add = (p, v) => {
    const ok = addToCart({
      product: p._id,
      name: p.name,
      image: p.images?.[0] || '',
      price: p.price,
      ...cartPromoFields(p),
      size: v.size,
      qty: 1,
      stock: stockOf(v),
    }, { showToast: placement === 'checkout', source: `${placement}_recs` });
    if (ok) setPicking(null);
  };
  const onAdd = (p) => {
    const variants = sortedVariants(p);
    const inStock = variants.filter((v) => stockOf(v) > 0);
    // 1 size, hoặc chỉ còn đúng 1 size → thêm luôn, khỏi bắt khách chọn
    if (isOneSize(p, variants) || inStock.length === 1) { if (inStock[0]) add(p, inStock[0]); return; }
    setPicking((cur) => (cur === p._id ? null : p._id));
  };
  const onOpen = (p, index) => {
    track('rec_click', { placement, strategy, productId: p._id, position: index + 1 });
    onNavigate?.();
  };

  const sizePicker = (p) => (
    <div role="group" aria-label={t('recs.chooseSize')} className="flex flex-wrap items-center gap-1 mt-1.5">
      {sortedVariants(p).map((v) => {
        const out = stockOf(v) <= 0;
        return (
          <button key={v.size} type="button" disabled={out} onClick={() => add(p, v)}
            aria-label={out ? `${v.size} — ${t('recs.soldOut')}` : `${t('recs.add')} ${v.size}`}
            className={`min-w-6 h-6 px-1 text-[10px] leading-none uppercase border transition-colors ${out
              ? 'border-[#E5E5E5] text-[#BDBDBD] line-through cursor-not-allowed'
              : 'border-[#D4D4D4] text-[#111] hover:border-[#111] hover:bg-[#111] hover:text-white'}`}>
            {v.size}
          </button>
        );
      })}
      <button type="button" onClick={() => setPicking(null)} aria-label={t('recs.cancel')}
        className="h-6 w-6 flex items-center justify-center text-[#6B6B6B] hover:text-[#111]">
        <X size={13} strokeWidth={1.5} />
      </button>
    </div>
  );

  const price = (p) => (
    <p className="text-[10px] sm:text-[11px] text-[#111] mt-0.5 whitespace-nowrap">
      {p.promotion && p.originalPrice > p.price && (
        <span className="mr-1.5 text-[#9E9E9E] line-through">{formatVND(p.originalPrice)}</span>
      )}
      {formatVND(p.price)}
    </p>
  );

  // Cả giỏ hàng và trang thanh toán: dải thẻ vuốt ngang. Giỏ hàng: dải chạm 2 mép drawer, ảnh đầu cách lề như các món
  // trong giỏ; trang thanh toán: nằm gọn trong khung tóm tắt đơn (khung đã có lề sẵn).
  // Giỏ hàng (có hàng hoặc trống): lưới 4 ô nằm ngang, cách lề như danh sách hàng — dùng đúng thẻ sản phẩm của trang Shop
  // (nền studio, ảnh hiện trọn, nút "+" thêm nhanh chọn size ngay trên ảnh)
  if (!checkout) {
    return (
      <section ref={ref} aria-labelledby={titleId} className="px-4 sm:px-6 pt-6 pb-5">
        <h3 id={titleId} className="text-[10px] sm:text-[11px] uppercase tracking-[0.04em] font-medium text-[#111] mb-3">
          {t('recs.cartTitle')}
        </h3>
        {/* Điện thoại: giỏ gần như full màn hình → 2 ô/dòng cho dễ nhìn, dễ bấm "+"; từ tablet: 4 ô/dòng */}
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 sm:gap-x-2 gap-y-4">
          {products.map((p, i) => (
            <li key={p._id} className="min-w-0">
              <ProductCard product={p} tone="studio" fit="contain" compact imageSizes="(min-width: 640px) 110px, 45vw"
                source={`${placement}_recs`} onNavigate={() => onOpen(p, i)} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section ref={ref} aria-labelledby={titleId} className={checkout ? 'mb-6 pt-1' : 'px-4 sm:px-6 pt-6 pb-5'}>
      <h3 id={titleId} className="text-[10px] sm:text-[11px] uppercase tracking-[0.04em] font-medium text-[#111] mb-3">
        {checkout ? t('recs.checkoutTitle') : t('recs.cartTitle')}
      </h3>
      <ul className={`flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory ${checkout ? '' : '-mx-4 px-4 scroll-px-4 sm:-mx-6 sm:px-6 sm:scroll-px-6'}`}>
        {products.map((p, i) => (
          // Thẻ dọc: ảnh vuông (104px giỏ hàng / 96px thanh toán) → tên → giá → nút Thêm
          <li key={p._id} className={`${checkout ? 'w-24' : 'w-[104px]'} shrink-0 snap-start`}>
            <Link href={`/products/${p.slug}`} onClick={() => onOpen(p, i)} className="block bg-[#F5F5F5] aspect-square overflow-hidden">
              <SiteImage src={p.images?.[0]} alt={p.name} width={208} height={208} sizes={checkout ? '96px' : '104px'}
                className="w-full h-full object-cover" />
            </Link>
            <Link href={`/products/${p.slug}`} onClick={() => onOpen(p, i)}
              className="block mt-2 text-[10px] sm:text-[11px] uppercase text-[#111] truncate hover:underline underline-offset-2">
              {p.name}
            </Link>
            {price(p)}
            {picking === p._id ? sizePicker(p) : (
              <button type="button" onClick={() => onAdd(p)} aria-label={`${t('recs.add')} ${p.name}`}
                className="mt-2 w-full h-7 inline-flex items-center justify-center gap-1 text-[10px] uppercase tracking-normal text-[#111] border border-[#D4D4D4] hover:border-[#111] transition-colors">
                <Plus size={12} strokeWidth={1.5} /> {t('recs.add')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
