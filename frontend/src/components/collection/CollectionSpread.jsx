"use client";
import Link from 'next/link';
import ScrollReveal from '@/components/motion/ScrollReveal';
import { collectionHref } from '@/lib/collections';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';

export const num = (i) => String(i + 1).padStart(2, '0');

// Tông nền rất nhạt, xen kẽ ẤM (ngà / kem) và LẠNH (xám xanh) theo thứ tự xuất hiện trên trang
// → 2 khối liền nhau không cùng tông. trio, collage giữ nền trắng của trang; cinema là ảnh tràn.
const BG = {
  split: 'bg-[#F7F7F5]',    // ngà (ấm)
  mosaic: 'bg-[#F1F2F4]',   // xám xanh nhạt (lạnh)
  pair: 'bg-[#F6F4F0]',     // kem (ấm)
  poster: 'bg-[#EFF1F2]',   // sương (lạnh)
  vertical: 'bg-[#F7F5F2]', // ngà sữa (ấm)
  center: 'bg-[#F0F1F3]',   // xám lạnh rất nhạt (lạnh)
};
// Chữ: không chân, sạch
const LABEL = 'text-[11px] uppercase tracking-[0.16em] text-[#7A7A76] tabular-nums';
const TITLE = 'font-light uppercase tracking-[-0.01em] leading-[1] text-[#111] break-words';
const IMG = 'h-full w-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/img:scale-[1.03]';
const SCREEN = 'lg:aspect-auto lg:h-[calc(100svh-64px)] lg:min-h-[560px]';
const GUTTER = 'px-4 sm:px-8 lg:px-12';

/**
 * Ảnh cắt gọn trong khung, phóng rất nhẹ khi rê chuột.
 * `zoom` + `focus`: ảnh CẬN CẢNH — phóng 1 phần của chính ảnh đó (như ảnh chi tiết chất liệu trong tạp chí),
 * vì mỗi bộ sưu tập chỉ có 1 ảnh. focus = điểm phóng (vd '55% 42%').
 */
function Frame({ c, className = '', eager = false, zoom = 1, focus = '50% 50%', wide = false }) {
  const detail = zoom > 1;
  return (
    // khung cần position để ảnh `fill` phủ kín (khung đã absolute thì giữ nguyên)
    <Link href={collectionHref(c)} aria-label={c.title}
      className={`group/img ${/\babsolute\b/.test(className) ? '' : 'relative '}block overflow-hidden bg-[#E9E9E6] ${className}`}>
      {/* ảnh cận cảnh (zoom) được phóng to → cần bản ảnh lớn hơn để không vỡ */}
      <SiteImage src={c.imageUrl} alt={detail ? '' : c.title} fill preload={eager} className={IMG}
        sizes={detail || wide ? '(min-width: 1024px) 90vw, 100vw' : '(min-width: 1024px) 60vw, 100vw'}
        style={detail ? { transform: `scale(${zoom})`, transformOrigin: focus } : undefined} />
    </Link>
  );
}

/** Tên bộ sưu tập (bấm được). */
function Name({ c, className = '' }) {
  return (
    <h2 className={className}>
      <Link href={collectionHref(c)} className="hover:opacity-60 transition-opacity">{c.title}</Link>
    </h2>
  );
}

/** Chú thích dưới ảnh: số · tên. */
function Caption({ c, index }) {
  return (
    <Link href={collectionHref(c)} className="mt-3 block truncate text-[12px] sm:text-[13px] font-light uppercase tracking-[0.06em] text-[#111] hover:opacity-60 transition-opacity">
      <span className={`${LABEL} mr-2`}>{num(index)}</span>{c.title}
    </Link>
  );
}

/**
 * 1 phần trên trang /collections (bấm ảnh hoặc tên để mở bộ sưu tập). 9 cấu trúc khác hẳn nhau:
 *  split    — tràn ngang: nửa nền ngà (ảnh nhỏ + tên) | nửa ảnh tràn mép
 *  trio     — 3 bộ sưu tập trên 1 hàng, chú thích bên dưới
 *  cinema   — ảnh ngang rất rộng như khung phim, tên chữ trắng đè lên
 *  mosaic   — lưới 3 ô: ảnh lớn + 2 ảnh cận cảnh xếp chồng, chú thích dưới lưới
 *  pair     — 2 bộ sưu tập cạnh nhau
 *  poster   — áp phích chữ: tên cỡ lớn 1 dòng, bên dưới bộ ba ảnh so le (cận cảnh · ảnh chính · cận cảnh)
 *  collage  — 1 hàng căn theo chân: ảnh lớn · ảnh cận cảnh nhỏ · cột chữ (số, nhãn, tên)
 *  vertical — tên viết dọc | ảnh cao | số thứ tự + ảnh cận cảnh
 *  center   — tên căn giữa, ảnh ngang rộng bên dưới
 */
export default function CollectionSpread({ variant, items, start }) {
  const [a] = items;
  const { t } = useT();

  if (variant === 'pair' || variant === 'trio') {
    const trio = variant === 'trio';
    return (
      <section className={`${trio ? '' : BG.pair} ${GUTTER} py-12 sm:py-20`}>
        <div className={`grid gap-x-3 sm:gap-x-5 gap-y-10 ${trio ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-2'}`}>
          {items.map((c, k) => (
            <ScrollReveal key={c._id} delay={k * 0.08} y={30} className={trio && k === 2 ? 'col-span-2 lg:col-span-1' : ''}>
              <div id={`c-${c._id}`} className="scroll-mt-24">
                <Frame c={c} className={trio ? (k === 2 ? 'aspect-[4/3] lg:aspect-[3/4]' : 'aspect-[3/4]') : 'aspect-[3/4] lg:aspect-[4/5]'} />
                <Caption c={c} index={start + k} />
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>
    );
  }

  if (variant === 'cinema') {
    return (
      <section id={`c-${a._id}`} className="scroll-mt-24 relative overflow-hidden aspect-[4/5] sm:aspect-[16/9] lg:aspect-[21/9]">
        <Frame c={a} wide className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
        <ScrollReveal y={24} className="absolute inset-x-0 bottom-0 px-5 sm:px-10 lg:px-12 pb-8 sm:pb-12 text-white">
          <p className="text-[11px] uppercase tracking-[0.16em] text-white/75 tabular-nums">|{num(start)}| {t('collections.label')}</p>
          <Name c={a} className="mt-3 font-light uppercase tracking-[-0.01em] leading-[1] text-[28px] sm:text-[44px] lg:text-[56px] break-words" />
        </ScrollReveal>
      </section>
    );
  }

  if (variant === 'mosaic') {
    return (
      <section id={`c-${a._id}`} className={`scroll-mt-24 ${BG.mosaic} ${GUTTER} py-12 sm:py-16`}>
        <ScrollReveal y={30}>
          <div className="grid grid-cols-2 lg:grid-cols-12 lg:grid-rows-2 gap-3 sm:gap-4 lg:h-[calc(100svh-200px)] lg:min-h-[520px]">
            <Frame c={a} className="col-span-2 lg:col-span-7 lg:row-span-2 aspect-[4/5] lg:aspect-auto" />
            <Frame c={a} zoom={2.2} focus="50% 30%" className="lg:col-span-5 aspect-square lg:aspect-auto" />
            <Frame c={a} zoom={2.4} focus="55% 75%" className="lg:col-span-5 aspect-square lg:aspect-auto" />
          </div>
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3">
            <Name c={a} className={`${TITLE} text-[22px] sm:text-[28px]`} />
            <p className={LABEL}>|{num(start)}| {t('collections.label')}</p>
          </div>
        </ScrollReveal>
      </section>
    );
  }

  if (variant === 'poster') {
    // cỡ chữ tự co theo độ dài tên → luôn 1 dòng vừa bề ngang, đọc trọn (ảnh không đè lên chữ)
    const L = (0.62 * Math.max(a.title.length, 4)).toFixed(2);
    return (
      <section id={`c-${a._id}`} className={`scroll-mt-24 ${BG.poster} ${GUTTER} pt-12 sm:pt-16 pb-14 sm:pb-20 overflow-hidden`}>
        <ScrollReveal y={30} className="flex flex-col items-center text-center">
          <p className={LABEL}>|{num(start)}| {t('collections.label')}</p>
          <h2 style={{ '--L': L }}
            className={`${TITLE} mt-4 whitespace-nowrap leading-[0.9] tracking-[-0.03em] text-[length:min(13vw,calc((100vw_-_40px)/var(--L)))] lg:text-[length:min(8vw,calc((100vw_-_380px)/var(--L)))]`}>
            <Link href={collectionHref(a)} className="hover:opacity-60 transition-opacity">{a.title}</Link>
          </h2>
          {/* bộ ba ảnh: cận cảnh · ảnh chính · cận cảnh, đặt so le */}
          <div className="mt-8 sm:mt-12 grid w-full max-w-[1100px] grid-cols-[1fr_1.45fr_1fr] items-start gap-3 sm:gap-6">
            <Frame c={a} zoom={2.2} focus="45% 35%" className="aspect-[3/4] mt-[18%]" />
            <Frame c={a} className="aspect-[3/4]" />
            <Frame c={a} zoom={2.4} focus="60% 72%" className="aspect-[3/4] mt-[36%]" />
          </div>
        </ScrollReveal>
      </section>
    );
  }

  if (variant === 'collage') {
    // 1 hàng căn theo chân: ảnh lớn · ảnh cận cảnh nhỏ hơn · cột chữ (số mờ, nhãn, tên) — không chồng chéo
    return (
      <section id={`c-${a._id}`} className={`scroll-mt-24 ${GUTTER} py-12 sm:py-20`}>
        <ScrollReveal y={30} className="grid grid-cols-2 lg:grid-cols-12 items-end gap-3 sm:gap-5 lg:gap-6">
          <Frame c={a} className="col-span-2 lg:col-span-5 aspect-[4/5]" />
          <Frame c={a} zoom={2} focus="55% 40%" className="lg:col-span-3 aspect-[3/4]" />
          <div className="lg:col-span-4 flex flex-col justify-end gap-4 lg:pl-4 pb-1">
            <span className="font-extralight text-[56px] lg:text-[96px] leading-[0.8] tracking-[-0.04em] text-[#111]/15 tabular-nums">{num(start)}</span>
            <div>
              <p className={LABEL}>{t('collections.label')}</p>
              <Name c={a} className={`${TITLE} mt-3 text-[22px] sm:text-[30px] lg:text-[36px]`} />
            </div>
          </div>
        </ScrollReveal>
      </section>
    );
  }

  if (variant === 'vertical') {
    return (
      <section id={`c-${a._id}`} className={`scroll-mt-24 ${BG.vertical} ${GUTTER} py-12 sm:py-16`}>
        <ScrollReveal y={30} className="flex flex-col lg:flex-row lg:items-stretch gap-6 lg:gap-12">
          {/* cỡ chữ dọc tự co theo độ dài tên → luôn 1 cột, vừa chiều cao ảnh */}
          <h2 style={{ '--vt': `${Math.min(64, Math.floor(520 / (0.78 * Math.max(a.title.length, 1))))}px` }}
            className={`${TITLE} text-[28px] sm:text-[40px] lg:text-[length:var(--vt)] lg:whitespace-nowrap lg:[writing-mode:vertical-rl] lg:rotate-180 lg:leading-[0.9] lg:self-end`}>
            <Link href={collectionHref(a)} className="hover:opacity-60 transition-opacity">{a.title}</Link>
          </h2>
          <Frame c={a} className="w-full lg:w-[48%] aspect-[4/5] lg:aspect-auto lg:h-[calc(100svh-180px)] lg:min-h-[520px]" />
          <div className="flex lg:flex-1 lg:flex-col justify-between items-end lg:items-start gap-6 lg:py-2">
            <span className="font-extralight text-[44px] lg:text-[72px] leading-[0.8] tracking-[-0.04em] text-[#111]/20 tabular-nums">{num(start)}</span>
            <Frame c={a} zoom={2} focus="55% 42%" className="hidden lg:block w-full max-w-[320px] aspect-[3/4]" />
          </div>
        </ScrollReveal>
      </section>
    );
  }

  if (variant === 'center') {
    return (
      <section id={`c-${a._id}`} className={`scroll-mt-24 ${BG.center} ${GUTTER} py-14 sm:py-20 text-center`}>
        <ScrollReveal y={30}>
          <p className={LABEL}>|{num(start)}| {t('collections.label')}</p>
          <Name c={a} className={`${TITLE} mt-4 text-[28px] sm:text-[44px] lg:text-[56px]`} />
          <Frame c={a} wide className="mt-10 sm:mt-12 mx-auto w-full max-w-[1200px] aspect-[4/5] sm:aspect-[16/9]" />
        </ScrollReveal>
      </section>
    );
  }

  // split
  return (
    <section id={`c-${a._id}`} className="scroll-mt-24 grid lg:grid-cols-2">
      <div className={`${BG.split} order-2 lg:order-1 flex flex-col items-center justify-center text-center px-5 py-12 lg:py-16`}>
        <ScrollReveal y={24} className="flex flex-col items-center">
          <Frame c={a} className="hidden lg:block w-[300px] xl:w-[340px] aspect-[4/5]" />
          <p className={`${LABEL} lg:mt-12`}>|{num(start)}|</p>
          <Name c={a} className={`${TITLE} mt-3 text-[20px] sm:text-[24px]`} />
        </ScrollReveal>
      </div>
      <Frame c={a} eager={start === 0} className={`order-1 lg:order-2 aspect-[4/5] ${SCREEN}`} />
    </section>
  );
}
