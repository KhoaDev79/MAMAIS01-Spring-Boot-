"use client";
import Link from 'next/link';
import { motion } from 'framer-motion';
import { formatVND, calcDiscount } from '@/utils/formatCurrency';
import { cartPromoFields } from '@/utils/cartPricing';
import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';
import useCart from '@/hooks/useCart';
import { preloadDetailImage, rememberPreview } from '@/lib/productPreview';

const SLIDE_MS = 1200; // rê chuột: mỗi ảnh hiện ~1,2 giây rồi mờ dần sang ảnh kế

/** Nền khung ảnh: mặc định xám rất nhạt; `dark` xám đậm hơn; `studio` (trang Shop) xám chuyển màu kiểu đèn studio. */
const TONES = { light: 'bg-[#F8F8F8]', dark: 'bg-[#EBEBEB]', studio: 'bg-studio' };

/** Cách đặt ảnh: mặc định phủ kín khung (phóng nhẹ); `fit="contain"` hiện trọn ảnh, không cắt (trang Shop). */
const FITS = {
  cover: 'object-cover mix-blend-multiply scale-[1.12]',
  contain: 'object-contain mix-blend-multiply',
};

/** Ảnh kế tiếp ĐÃ TẢI XONG sau ảnh đang hiện (ảnh chưa xong thì bỏ qua, lượt sau thử lại). */
const nextReady = (v, count) => {
  for (let k = 1; k <= count; k++) {
    const i = (v.slide + k) % count;
    if (v.ready.has(i)) return i;
  }
  return v.slide;
};

const SIZE_ORDER = { S: 1, M: 2, L: 3, XL: 4, XXL: 5 };

/**
 * Thẻ sản phẩm. Nút "+" dưới ảnh, cạnh tên: thêm nhanh vào giỏ —
 * món có size → mở bảng chọn size ở đáy ảnh (size hết hàng gạch đi, không bấm được); món 1 size → thêm luôn;
 * hết hàng → không có nút. `quickAdd={false}` để tắt.
 * `compact`: chữ nhỏ, ẩn dòng size (ô hẹp như lưới 4 ô trong giỏ hàng). `onNavigate`: gọi khi bấm mở sản phẩm
 * (vd. đóng giỏ hàng, ghi tracking). `source`: nguồn ghi vào sự kiện add_to_cart khi thêm nhanh.
 */
const ProductCard = ({
  product, aiMatch = false, tone = 'light', fit = 'cover', imageSizes = '(min-width: 1024px) 33vw, 50vw', quickAdd = true,
  compact = false, onNavigate, source = 'quick_add',
  preload = false, // thẻ ở màn hình đầu (ảnh lớn nhất — LCP): tải ảnh chính ngay, ưu tiên cao
}) => {
  const bg = TONES[tone] || TONES.light;
  const { t } = useT();
  const [isHovered, setIsHovered] = useState(false);
  // slide: ảnh đang hiện (mờ dần lên ở lớp trên cùng); prev: ảnh vừa rồi, giữ nguyên bên dưới cho tới khi ảnh mới hiện hẳn;
  // ready: các ảnh đã tải xong — chỉ chuyển sang ảnh đã sẵn sàng (không chớp nền trống)
  const [{ slide, prev, ready }, setView] = useState(() => ({ slide: 0, prev: 0, ready: new Set([0]) }));
  const show = (v, next) => (next === v.slide ? v : { ...v, slide: next, prev: v.slide });
  const [warm, setWarm] = useState(false); // đã rê chuột lần nào chưa → tải hết các ảnh sau
  // thẻ đã ở gần màn hình → tải sẵn (ưu tiên thấp) ảnh thứ 2 — ảnh hiện đầu tiên khi rê chuột → đổi ảnh tức thì
  const [near, setNear] = useState(false);
  const cardRef = useRef(null);
  const [sizesOpen, setSizesOpen] = useState(false); // bảng chọn size của nút "+"
  const { addToCart } = useCart();

  // Thêm nhanh: các size theo thứ tự S → XXL; sản phẩm 1 size (phụ kiện) thì thêm luôn khi bấm "+"
  const variants = [...(product.variants || [])].sort((a, b) => (SIZE_ORDER[a.size] || 99) - (SIZE_ORDER[b.size] || 99));
  const inStock = variants.some((v) => (Number(v.stock) || 0) > 0);
  const oneSize = product.hasSizes === false || (variants.length === 1 && variants[0].size === 'ONE SIZE');
  const add = (variant) => {
    const ok = addToCart({
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      ...cartPromoFields(product),
      size: variant.size,
      qty: 1,
      stock: Number(variant.stock) || 0,
    }, { showToast: !source.endsWith('_recs'), source }); // món gợi ý trong giỏ / thanh toán: thêm lặng lẽ
    if (ok) setSizesOpen(false);
  };
  const onPlus = () => {
    if (oneSize) { const v = variants.find((x) => (Number(x.stock) || 0) > 0); if (v) add(v); return; }
    setSizesOpen((o) => !o);
  };

  const images = product.images?.length ? product.images : ['https://via.placeholder.com/400x533?text=NO+IMAGE'];
  const multi = images.length > 1;

  // Thẻ cách màn hình ~1 màn → đánh dấu "gần" (1 lần) để tải sẵn ảnh thứ 2
  useEffect(() => {
    if (!multi || near || !cardRef.current || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '100% 0px' });
    io.observe(cardRef.current);
    return () => io.disconnect();
  }, [multi, near]);
  const shown = ready.has(slide) ? slide : prev;
  // ảnh i tải xong; đang rê chuột mà vẫn ở ảnh đầu và đây là ảnh 2 → đổi sang ngay
  const markReady = (i, hovering) => setView((v) => {
    if (v.ready.has(i)) return v;
    const next = { ...v, ready: new Set(v.ready).add(i) };
    return hovering && i === 1 && v.slide === 0 ? show(next, 1) : next;
  });

  // Đang rê chuột: chuyển ngay sang ảnh 2 rồi lần lượt qua tất cả ảnh (lặp lại); rời chuột → về ảnh đầu
  useEffect(() => {
    if (!isHovered || !multi) return undefined;
    const t = setInterval(() => setView((v) => show(v, nextReady(v, images.length))), SLIDE_MS);
    return () => clearInterval(t);
  }, [isHovered, multi, images.length]);

  // Rê chuột dừng trên thẻ ~80ms (không tính lướt qua lưới) / chạm vào thẻ → tải trước ảnh lớn của trang sản phẩm
  const href = `/products/${product.slug || product._id}`;
  const intent = useRef(null);
  const warmDetail = () => preloadDetailImage(product.images?.[0]);
  useEffect(() => () => clearTimeout(intent.current), []);
  // Bấm mở sản phẩm: nhớ tên, giá + đúng ảnh thẻ đang hiện (đã có trong cache) → trang sản phẩm hiện ngay, không khung xám
  const onOpen = () => {
    onNavigate?.();
    const img = cardRef.current?.querySelector('img');
    rememberPreview(product.slug || product._id, {
      name: product.name,
      price: product.price,
      originalPrice: product.originalPrice,
      image: product.images?.[0],
      imageCount: product.images?.length || 1,
      cardSrc: img?.complete && img.naturalWidth ? img.currentSrc : null,
    });
  };

  const onEnter = () => {
    clearTimeout(intent.current);
    intent.current = setTimeout(warmDetail, 80);
    setIsHovered(true);
    setWarm(true);
    // ảnh 2 đã tải sẵn → đổi ngay; chưa xong → đổi ngay khi tải xong (markReady)
    if (multi) setView((v) => (v.ready.has(1) ? show(v, 1) : v));
  };
  const onLeave = () => {
    clearTimeout(intent.current);
    setIsHovered(false);
    setSizesOpen(false);
    setView((v) => show(v, 0));
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      ref={cardRef}
      className="group relative h-full bg-white flex flex-col"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onKeyDown={(e) => { if (e.key === 'Escape') setSizesOpen(false); }}
    >
      <Link href={href} onClick={onOpen} onPointerDown={warmDetail} className="block relative h-full flex flex-col">
        {/* Khung ảnh nền xám nhạt; mix-blend-multiply: nền trắng của ảnh sản phẩm hòa vào màu khung */}
        <div className={`aspect-[4/5] w-full ${bg} relative overflow-hidden flex-shrink-0`}>
          {/* Mỗi ảnh 1 lớp riêng có nền xám (isolate) → mix-blend chỉ hòa với nền khung, không trộn với ảnh khác */}
          {images.map((src, i) => (i === 0 || warm || (i === 1 && near)) && (
            <div
              key={`${i}-${src}`}
              className={`absolute inset-0 isolate ${bg} ${
                i === shown ? 'z-[2] opacity-100 transition-opacity duration-700 ease-in-out' : i === prev ? 'z-[1] opacity-100' : 'z-0 opacity-0'
              }`}
              aria-hidden={i !== 0}
            >
              <SiteImage src={src} alt={i === 0 ? product.name : ''} fill sizes={imageSizes}
                // ảnh sau: tải ngay khi được gắn (không chờ lazy), ưu tiên thấp để không giành băng thông với ảnh chính
                {...(i > 0 ? { loading: 'eager', fetchPriority: 'low' } : { preload })}
                onLoad={() => markReady(i, isHovered)}
                className={FITS[fit] || FITS.cover} />
            </div>
          ))}

          {/* Tìm kiếm thông minh: sản phẩm tìm được nhờ AI (theo ý nghĩa mô tả, không khớp tên) */}
          {aiMatch && (
            <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 bg-white/90 backdrop-blur-sm px-2 py-1 text-[10px] font-semibold uppercase text-[#111]">
              <span aria-hidden="true">✦</span> {t('productCard.aiBadge')}
            </span>
          )}

          {/* Đang trong chương trình khuyến mãi: badge % tiết kiệm ở góc trên trái khung ảnh (không làm dòng giá xuống hàng) */}
          {product.promotion && product.originalPrice > product.price && (
            <span className="absolute top-2 left-2 sm:top-3 sm:left-3 z-10 inline-flex items-center bg-[#D0021B] px-1.5 sm:px-2 py-[3px] sm:py-1 text-[10px] sm:text-[11px] font-medium leading-none text-white tabular-nums pointer-events-none">
              -{calcDiscount(product.price, product.originalPrice)}%
            </span>
          )}

          {/* Sold Out Overlay */}
          {product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) === 0 && isHovered && (
            <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px] flex items-center justify-center z-10 transition-all duration-300 pointer-events-none">
              <span className="text-black font-black text-[12px] sm:text-sm tracking-normal uppercase">
                {t('productCard.soldOut')}
              </span>
            </div>
          )}

        </div>

        {/* Thông tin: căn trái dưới khung ảnh — tên, giá (xám); rê chuột hiện các size */}
        <div className="pt-2 sm:pt-3 pb-2 text-left flex-1">
          <h3 className={`${compact ? 'text-[10px] sm:text-[11px]' : 'text-[11px] sm:text-[13px]'} font-normal text-[#111] uppercase tracking-normal truncate ${quickAdd && inStock ? 'pr-7' : ''}`}>
            {product.name}
          </h3>
          {product.promotion && product.originalPrice > product.price ? (
            // Đang trong chương trình khuyến mãi: giá gốc gạch ngang → giá sau giảm (đen); % tiết kiệm nằm trên góc ảnh
            <p className={`mt-1 flex flex-wrap items-baseline gap-x-2 ${compact ? 'text-[10px] sm:text-[11px]' : 'text-[10px] sm:text-[13px]'}`}>
              <span className="text-[#9E9E9E] line-through">{formatVND(product.originalPrice)}</span>
              <span className="text-[#111]">{formatVND(product.price)}</span>
            </p>
          ) : (
            <p className={`mt-1 ${compact ? 'text-[10px] sm:text-[11px]' : 'text-[10px] sm:text-[13px]'} text-[#6B6B6B] whitespace-nowrap`}>{formatVND(product.price)}</p>
          )}
          {!compact && product.hasSizes !== false && product.variants?.length > 0 && (
            // size chỉ hiện khi rê chuột → điện thoại / máy tính bảng (không rê chuột) không chừa dòng trống
            <p className={`mt-1 h-4 hidden lg:flex gap-2 text-[11px] text-[#6B6B6B] uppercase transition-opacity duration-300 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
              {[...new Set(variants.map(v => v.size))].map(size => <span key={size}>{size}</span>)}
            </p>
          )}
        </div>
      </Link>

      {/* Thêm nhanh vào giỏ. Lớp phủ trùng khung ảnh (nằm NGOÀI link → bấm không mở trang sản phẩm):
          bảng chọn size ở đáy ảnh, nút "+" ngay dưới ảnh bên phải tên. */}
      {quickAdd && inStock && (
        <div className="absolute inset-x-0 top-0 aspect-[4/5] pointer-events-none z-20">
          {sizesOpen && !oneSize && compact && (
            // Thẻ hẹp (gợi ý trong giỏ / trang thanh toán): khung trắng phủ trọn ảnh, size xếp dọc ở giữa
            // → không tràn sang thẻ bên cạnh
            <div className="absolute inset-0 pointer-events-auto bg-white border border-[#111] flex flex-col"
              role="group" aria-label={t('productCard.chooseSize')}>
              <div className="flex-1 min-h-0 flex flex-col items-center justify-evenly py-1">
                {variants.map((v) => {
                  const out = (Number(v.stock) || 0) <= 0;
                  return (
                    <button key={v.size} type="button" disabled={out} onClick={() => add(v)}
                      aria-label={out ? `${v.size} — ${t('productCard.soldOut')}` : `${t('productCard.addSize', { size: v.size })}`}
                      className={`w-full text-[11px] sm:text-[12px] leading-none uppercase transition-colors ${out
                        ? 'text-[#BDBDBD] line-through cursor-not-allowed'
                        : 'text-[#111] hover:underline underline-offset-4'}`}>
                      {v.size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {sizesOpen && !oneSize && !compact && (
            // Dải mỏng ở đáy ảnh: chữ "Chọn size" + các ô size nhỏ trên CÙNG 1 hàng (chiếm ít diện tích ảnh)
            <div className="absolute inset-x-0 bottom-0 pointer-events-auto bg-white/55 backdrop-blur-md px-2 py-1.5 flex items-center gap-2"
              role="group" aria-label={t('productCard.chooseSize')}>
              <span className="shrink-0 text-[9px] sm:text-[10px] uppercase tracking-[0.04em] text-[#333]" aria-hidden="true">{t('productCard.chooseSize')}</span>
              <div className="flex flex-wrap gap-1">
                {variants.map((v) => {
                  const out = (Number(v.stock) || 0) <= 0;
                  return (
                    <button key={v.size} type="button" disabled={out} onClick={() => add(v)}
                      aria-label={out ? `${v.size} — ${t('productCard.soldOut')}` : `${t('productCard.addSize', { size: v.size })}`}
                      className={`min-w-6 h-5 px-1 text-[9px] sm:text-[10px] leading-none uppercase border transition-colors ${out
                        ? 'relative border-[#111]/20 bg-white/30 text-[#7A7A7A] cursor-not-allowed overflow-hidden before:absolute before:left-[-20%] before:top-1/2 before:w-[140%] before:h-px before:bg-[#C4C4C4] before:-rotate-[32deg] before:content-[\'\']'
                        : 'border-[#111]/30 bg-white/60 text-[#111] hover:border-[#111] hover:bg-[#111] hover:text-white'}`}>
                      {v.size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <button type="button" onClick={onPlus} aria-expanded={oneSize ? undefined : sizesOpen}
            aria-label={t('productCard.add', { name: product.name })}
            className="absolute right-0 top-full mt-2 pointer-events-auto h-7 w-7 -mr-1 flex items-center justify-center text-[#111] hover:opacity-60 transition-opacity">
            <Plus size={18} strokeWidth={1} className={`w-4 h-4 sm:w-[18px] sm:h-[18px] transition-transform duration-200 ${sizesOpen ? 'rotate-45' : ''}`} />
          </button>
        </div>
      )}
    </motion.div>
  );
};

export default ProductCard;
