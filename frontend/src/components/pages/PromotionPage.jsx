"use client";
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProductCard from '@/components/ProductCard';
import SiteImage from '@/components/ui/SiteImage';
import Spinner from '@/components/ui/Spinner';
import Dropdown from '@/components/ui/Dropdown';
import { GAP_X } from '@/components/shop/ShopBlocks';
import { getPromotionAPI, previewPromotionAPI } from '@/api/promotionApi';
import { calcDiscount } from '@/utils/formatCurrency';
import { useHasMounted } from '@/hooks/useHasMounted';
import { useT } from '@/i18n/LanguageProvider';

const TZ = 'Asia/Ho_Chi_Minh';

/** "30/11/2026" theo giờ Việt Nam (đúng ngày dù khách ở nước ngoài). */
const formatVnTime = (iso, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'vi-VN', {
  timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric',
}).format(new Date(iso));

const SORTS = ['default', 'discount', 'priceAsc', 'priceDesc'];

/** Chuẩn hóa để tìm kiếm không phân biệt dấu / hoa thường: "HÔTEL Đen" → "hotel den". */
const fold = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

/** Tách số mili-giây còn lại thành ngày / giờ / phút / giây. */
const parts = (ms) => ({
  d: Math.floor(ms / 86_400_000), h: Math.floor((ms % 86_400_000) / 3_600_000),
  m: Math.floor((ms % 3_600_000) / 60_000), s: Math.floor((ms % 60_000) / 1000),
});

/**
 * Đồng hồ đếm ngược dạng ô số lớn: NGÀY : GIỜ : PHÚT : GIÂY (ô ngày chỉ hiện khi còn ≥ 1 ngày).
 * Trên server / trước khi trang chạy ở trình duyệt hiện "--" giữ chỗ (không nhảy bố cục). Hết giờ → gọi onEnd 1 lần.
 */
function Countdown({ endsAt, onEnd, live }) {
  const { t } = useT();
  const end = new Date(endsAt).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  const left = Math.max(0, end - now);
  useEffect(() => { if (live && left === 0) onEnd(); }, [live, left, onEnd]);
  const p = parts(left);
  const pad = (n) => (live ? String(n).padStart(2, '0') : '--');
  const cells = [
    ...(p.d > 0 ? [[p.d, t('promo.unit.d')]] : []),
    [p.h, t('promo.unit.h')], [p.m, t('promo.unit.m')], [p.s, t('promo.unit.s')],
  ];
  return (
    <div className="flex items-start justify-center gap-2 sm:gap-3" role="timer" aria-label={t('promo.endsIn')}>
      {cells.map(([n, unit], i) => (
        <div key={unit} className="flex items-start gap-2 sm:gap-3">
          {i > 0 && <span aria-hidden="true" className="pt-2 sm:pt-3 text-[18px] sm:text-[22px] font-light text-[#BDBDBD]">:</span>}
          <div className="flex flex-col items-center">
            <span className="flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center border border-[#111] text-[20px] sm:text-[28px] font-light tabular-nums text-[#111]">
              {pad(n)}
            </span>
            <span className="mt-2 text-[9px] sm:text-[10px] uppercase tracking-[0.14em] text-[#6B6B6B]">{unit}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Trang chương trình khuyến mãi — phong cách tạp chí tối giản: banner tràn màn hình, chữ lớn, lưới sản phẩm thoáng.
 * Hết giờ khi khách đang xem → tự chuyển sang thông báo "đã kết thúc" (giá khuyến mãi không còn hiệu lực).
 */
export default function PromotionPage({ slug, previewId, initial, initialStatus }) {
  const { t, lang } = useT();
  const router = useRouter();
  const mounted = useHasMounted();
  const [data, setData] = useState(initial);
  const [status, setStatus] = useState(initialStatus);
  const [ended, setEnded] = useState(false);
  const [sort, setSort] = useState('default');
  const [pct, setPct] = useState('all'); // lọc theo mức giảm: 'all' | số %
  const [query, setQuery] = useState(''); // tìm theo tên sản phẩm trong chương trình

  // Xem trước (admin) hoặc server không lấy được (backend chậm) → tải ở trình duyệt
  const needsClientLoad = Boolean(previewId) || (!initial && initialStatus !== 404);
  useEffect(() => {
    if (!needsClientLoad) return;
    let ignore = false;
    (previewId ? previewPromotionAPI(previewId) : getPromotionAPI(slug))
      .then(({ data: d }) => { if (!ignore) { setData(d); setStatus(200); } })
      .catch((err) => { if (!ignore) setStatus(err.response?.status || 500); });
    return () => { ignore = true; };
  }, [needsClientLoad, previewId, slug]);

  const promo = data?.promotion;
  const off = (p) => calcDiscount(p.price, p.originalPrice);
  // Các mức giảm THỰC CÓ trong chương trình (vd 50%, 30%, 10%) → lựa chọn lọc, cao trước
  const levels = useMemo(
    () => [...new Set((data?.products || []).map((p) => calcDiscount(p.price, p.originalPrice)).filter((n) => n > 0))].sort((a, b) => b - a),
    [data],
  );
  const total = data?.products?.length || 0;
  const products = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const list = (data?.products || [])
      .filter((p) => pct === 'all' || calcDiscount(p.price, p.originalPrice) === Number(pct))
      .filter((p) => { const name = fold(p.name); return words.every((w) => name.includes(w)); });
    if (sort === 'discount') list.sort((a, b) => off(b) - off(a));
    if (sort === 'priceAsc') list.sort((a, b) => a.price - b.price);
    if (sort === 'priceDesc') list.sort((a, b) => b.price - a.price);
    return list;
  }, [data, sort, pct, query]);

  const onEnd = useCallback(() => {
    if (previewId) return;
    setEnded(true);
    router.refresh(); // Navbar / thanh chữ chạy cũng được làm mới theo server
  }, [previewId, router]);

  useEffect(() => {
    if (promo) document.title = `${promo.name} — MAMAÉ Atelier`;
  }, [promo]);

  if (!promo && needsClientLoad && status !== 404 && status < 400) {
    return <div className="pt-32 pb-24 flex justify-center"><Spinner size="lg" /></div>;
  }

  if (!promo || ended) {
    return (
      <div className="pt-36 pb-28 px-6 text-center">
        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-[#6B6B6B]">{t('promo.endedEyebrow')}</p>
        <h1 className="mt-4 text-[18px] sm:text-2xl font-normal uppercase tracking-[0.02em] text-[#111]">
          {ended && promo ? promo.name : t('promo.endedTitle')}
        </h1>
        <p className="mt-3 text-[12px] sm:text-sm text-[#6B6B6B]">{t('promo.endedText')}</p>
        <Link href="/shop" className="mt-8 inline-block border border-[#111] px-8 py-3 text-[11px] uppercase tracking-[0.06em] text-[#111] hover:bg-[#111] hover:text-white transition-colors">
          {t('promo.backToShop')}
        </Link>
      </div>
    );
  }

  // "Giảm đến X%": mức giảm LỚN NHẤT thực có trong các sản phẩm của chương trình (không phải mức cài chung)
  const percent = levels.length > 0 ? levels[0] : null;
  // Tiêu đề phụ chỉ hiện khi khác tên chương trình (tránh lặp "BLACK FRIDAY" nhiều lần)
  const showHeadline = promo.headline && promo.headline.trim().toLowerCase() !== promo.name.trim().toLowerCase();

  return (
    <div className="bg-white pb-20">
      {previewId && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-[#111] text-white px-5 py-2 text-[11px] uppercase tracking-[0.06em]">
          {t('promo.previewBanner')} · {data.status}
        </div>
      )}

      {/* Banner: chỉ ảnh, không chữ đè lên; tràn từ mép trên màn hình → thanh menu trong suốt nằm trên ảnh (như trang chủ) */}
      {promo.bannerUrl && (
        <section className="relative w-full aspect-[4/5] sm:aspect-[16/9] max-h-[92vh] overflow-hidden bg-[#F5F5F5]">
          <SiteImage src={promo.bannerUrl} alt={promo.name} fill sizes="100vw" preload className="object-cover object-center" />
        </section>
      )}

      {/* Tên chương trình + nhãn ưu đãi + đồng hồ đếm ngược dạng ô số */}
      <section className={`px-4 sm:px-6 lg:px-12 text-center ${promo.bannerUrl ? 'pt-12 sm:pt-16' : 'pt-32 sm:pt-40'} pb-12 sm:pb-16`}>
        {/* Nhãn liền khối: "đang diễn ra" (chấm đỏ nhấp nháy) | mức giảm lớn nhất (nền đỏ) */}
        <div className="flex justify-center">
          <div className="inline-flex items-stretch border border-[#111] text-[10px] sm:text-[11px] uppercase leading-none">
            <span className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 tracking-[0.18em] text-[#111]">
              <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#D0021B] opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#D0021B]" />
              </span>
              {t('promo.limited')}
            </span>
            {percent != null && (
              <span className="flex items-center gap-1.5 bg-[#D0021B] px-3 sm:px-4 text-white tracking-[0.12em]">
                {t('promo.upToLabel')}
                <span className="text-[13px] sm:text-[15px] font-semibold tracking-normal tabular-nums">{percent}%</span>
              </span>
            )}
          </div>
        </div>
        <h1 className="mt-5 text-[34px] sm:text-6xl lg:text-[80px] font-normal uppercase leading-[0.95] tracking-[-0.01em] text-[#111]">
          {promo.name}
        </h1>
        {showHeadline && (
          <p className="mt-4 text-[11px] sm:text-[13px] uppercase tracking-[0.14em] text-[#6B6B6B]">{promo.headline}</p>
        )}
        {promo.description && (
          <p className="mx-auto mt-5 max-w-xl text-[12px] sm:text-sm leading-relaxed text-[#333] whitespace-pre-line">{promo.description}</p>
        )}
        <div className="mt-8 sm:mt-10">
          <p className="mb-4 text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#111]">{t('promo.endsIn')}</p>
          <Countdown endsAt={promo.endsAt} onEnd={onEnd} live={mounted} />
          <p className="mt-6 text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-[#9E9E9E] tabular-nums">
            {formatVnTime(promo.startsAt, lang)} — {formatVnTime(promo.endsAt, lang)}
          </p>
        </div>
      </section>


      {/* Thanh công cụ: nút bo tròn viền xám nhạt (rê / chọn → đậm) — lọc mức giảm (bấm lại để bỏ) · tìm kiếm · sắp xếp */}
      <div className="px-1.5 sm:px-2 lg:px-[11vw] py-5 lg:py-7 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6">
        {levels.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="shrink-0 mr-2 text-[11px] uppercase tracking-[0.08em] text-[#8A8A8A]">{t('promo.filterBy')}</span>
            {levels.map((n) => {
              const on = String(pct) === String(n);
              return (
                <button key={n} type="button" aria-pressed={on} onClick={() => setPct(on ? 'all' : String(n))}
                  className={`h-10 shrink-0 inline-flex items-center gap-2 rounded-full border px-5 text-[11px] font-medium uppercase tracking-[0.08em] transition-colors ${
                    on ? 'border-[#111] bg-[#111] text-white' : 'border-[#DADADA] bg-white text-[#111] hover:border-[#111]'}`}>
                  -{n}%
                  {on && (
                    <svg width="8" height="8" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                      <path d="M1 1l8 8M9 1l-8 8" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2 lg:ml-auto">
          <label className="group flex h-10 flex-1 lg:flex-none lg:w-72 items-center gap-2.5 rounded-full border border-[#DADADA] bg-white px-5 transition-colors hover:border-[#111] focus-within:border-[#111]">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="-ml-0.5 shrink-0 text-[#8A8A8A] group-focus-within:text-[#111] transition-colors">
              <circle cx="11" cy="11" r="6" /><line x1="15.5" y1="15.5" x2="19" y2="19" />
            </svg>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('promo.searchPh')} aria-label={t('promo.searchPh')}
              className="w-full bg-transparent text-[12px] text-[#111] placeholder:uppercase placeholder:text-[11px] placeholder:tracking-[0.08em] placeholder:text-[#8A8A8A] focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label={t('promo.searchClear')} className="shrink-0 p-0.5 text-[#111] hover:opacity-60">
                <svg width="9" height="9" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M1 1l8 8M9 1l-8 8" /></svg>
              </button>
            )}
          </label>
          <Dropdown variant="pill" label={t('promo.sortBy')} prefix={`${t('promo.sortBy')}:`} value={sort} onChange={setSort}
            options={SORTS.map((x) => ({ value: x, label: t(`promo.sort.${x}`) }))} />
        </div>
      </div>

      {(query.trim() || pct !== 'all') && products.length > 0 && (
        <p className="px-1.5 sm:px-2 lg:px-[11vw] text-[11px] sm:text-[12px] uppercase tracking-[0.06em] text-[#111]">
          {t('promo.countOf', { n: products.length, total })}
        </p>
      )}

      {products.length === 0 ? (
        <div className="px-4 py-20 text-center text-[11px] uppercase tracking-[0.04em] text-[#6B6B6B]">
          <p>{total === 0 ? t('promo.noProducts') : t('promo.noMatch')}</p>
          {total > 0 && (
            <button type="button" onClick={() => { setQuery(''); setPct('all'); }}
              className="mt-4 border-b border-[#111] pb-0.5 text-[#111] hover:opacity-60 transition-opacity">
              {t('promo.clearFilters')}
            </button>
          )}
        </div>
      ) : (
        <div className={`px-1.5 sm:px-2 lg:px-[11vw] pt-4 lg:pt-[1.5vw] grid grid-cols-2 lg:grid-cols-4 ${GAP_X} gap-y-6 lg:gap-y-[3vw]`}>
          {products.map((p) => (
            <ProductCard key={p._id} product={p} tone="studio" fit="contain"
              imageSizes="(min-width: 1024px) 20vw, 50vw" />
          ))}
        </div>
      )}
    </div>
  );
}
