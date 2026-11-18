"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  motion, useAnimationFrame, useInView, useMotionValue, useScroll, useSpring, useTransform, useVelocity,
} from 'framer-motion';
import useReducedMotionSafe from '@/components/motion/useReducedMotionSafe';
import { useSiteImages } from '@/lib/siteImages';
import { getFeaturedProductsAPI, getProductsAPI } from '@/api/productApi';
import { formatVND } from '@/utils/formatCurrency';
import MaskText from '@/components/motion/MaskText';
import ScrollReveal from '@/components/motion/ScrollReveal';
import ParallaxImage from '@/components/motion/ParallaxImage';
import { storySerif } from '@/components/home/fonts';
import { StoryTitle, StoryTagline, StoryLink, SURFACE, toneOf } from './StoryParts';
import SiteImage from '@/components/ui/SiteImage';

/**
 * Các bố cục "động" của trang /the-new (đăng ký trong FashionStorytelling):
 * intro (ảnh mở rộng khi cuộn) · marquee (1 hàng chữ chạy theo tốc độ cuộn) · horizontal (lookbook kéo / vuốt ngang)
 * · products (sản phẩm nổi bật kéo / vuốt ngang) · quad (4 ảnh vuông 4 góc) · stack (banner xếp tầng).
 * Chỉ transform / opacity / clip-path → không xô lệch bố cục. Giảm chuyển động → bản tĩnh.
 */

const PAD = 'px-4 sm:px-8 lg:px-14';
const EASE = [0.22, 1, 0.36, 1];
const SPRING = { stiffness: 140, damping: 32, mass: 0.35 };

/* ───────────────────────── intro ───────────────────────── */

/**
 * Mở đầu: chữ THE NEW đen cực lớn trên nền trắng, ảnh nằm trong 1 "cửa sổ" bo góc phía dưới; cuộn xuống → cửa sổ
 * mở rộng tràn màn hình, "nuốt" dần dòng chữ, rồi tagline trắng hiện ra. Section cao 240vh, phần nhìn thấy được ghim.
 */
export function IntroReveal({ s }) {
  const img = useSiteImages();
  const reduce = useReducedMotionSafe();
  const ref = useRef(null);
  const mobile = useRef(false);
  useEffect(() => { mobile.current = !window.matchMedia('(min-width: 768px)').matches; }, []);

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, SPRING);
  // cửa sổ: [trên, phải, dưới, trái] (%) lúc đầu → 0 khi cuộn hết 70% section
  const clipPath = useTransform(p, (v) => {
    const t = 1 - Math.min(v / 0.7, 1);
    const [top, side, bottom] = mobile.current ? [50, 6, 9] : [47, 30, 7];
    return `inset(${top * t}% ${side * t}% ${bottom * t}% ${side * t}% round ${20 * t}px)`;
  });
  const imgScale = useTransform(p, [0, 0.8], [1.35, 1]);
  const titleY = useTransform(p, [0, 0.7], ['0%', '30%']);
  const titleScale = useTransform(p, [0, 0.7], [1, 0.92]);
  const tagOpacity = useTransform(p, [0.66, 0.88], [0, 1]);
  const tagY = useTransform(p, [0.66, 0.88], [30, 0]);
  const shade = useTransform(p, [0.4, 0.9], [0, 0.25]);

  const src = img(s.images[0].slot);
  const alt = s.images[0].alt || '';
  const title = (
    <h1 className={`${storySerif.className} uppercase leading-[0.8] tracking-[-0.03em] text-[12vw] md:text-[7vw] text-[#111]`}>
      <MaskText text={s.title} animateOnMount delay={0.15} stagger={0.12} />
    </h1>
  );

  if (reduce) {
    return (
      <section ref={ref} className="bg-white pt-[14vh]">
        <div className={`${PAD} text-center`}>
          <p className="text-[12px] uppercase tracking-[0.16em] text-[#6B6B6B] mb-4">{s.kicker}</p>
          {title}
          <StoryTagline className="mt-4">{s.tagline}</StoryTagline>
        </div>
        <SiteImage src={src} alt={alt} width={1920} height={1280} sizes="100vw" className="mt-10 h-[80svh] w-full object-cover" />
      </section>
    );
  }

  return (
    <section ref={ref} className="relative h-[240svh] bg-white">
      <div className="sticky top-0 h-[100svh] min-h-[560px] overflow-hidden">
        {/* dòng chữ nằm dưới lớp ảnh → ảnh mở rộng sẽ phủ lên */}
        <motion.div className={`absolute inset-x-0 top-[13svh] md:top-[11svh] ${PAD} text-center`} style={{ y: titleY, scale: titleScale }}>
          <motion.p className="text-[11px] sm:text-[12px] uppercase tracking-[0.18em] text-[#6B6B6B] mb-3 sm:mb-5"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.1, ease: EASE }}>
            {s.kicker}
          </motion.p>
          {title}
        </motion.div>

        <motion.div className="absolute inset-0 overflow-hidden bg-[#EDEDED]" style={{ clipPath, willChange: 'clip-path' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.1, delay: 0.45, ease: EASE }}>
          <motion.div className="absolute inset-0" style={{ scale: imgScale }}>
            {/* ảnh phóng to dần khi cuộn → tải bản lớn hơn khung để không mờ */}
            <SiteImage src={src} alt={alt} draggable={false} fill sizes="150vw" preload className="object-cover" />
          </motion.div>
          <motion.div className="absolute inset-0 bg-black" style={{ opacity: shade }} />
        </motion.div>

        <motion.div className={`absolute inset-x-0 bottom-0 ${PAD} pb-10 sm:pb-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white`}
          style={{ opacity: tagOpacity, y: tagY }}>
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/80">{s.kicker}</p>
          <StoryTagline tone="light" className="sm:!text-[28px]">{s.tagline}</StoryTagline>
        </motion.div>
      </div>
    </section>
  );
}

/* ───────────────────────── marquee ───────────────────────── */

const wrap = (min, max, v) => {
  const r = max - min;
  return ((((v - min) % r) + r) % r) + min;
};

/**
 * Chữ chạy vô tận 1 hàng; cuộn trang nhanh thì chữ chạy nhanh hơn, cuộn lên thì đổi chiều.
 * Chỉ chạy khi đang thấy trên màn hình (ra khỏi màn hình thì dừng hẳn cho nhẹ máy).
 */
export function Marquee({ s }) {
  const reduce = useReducedMotionSafe();
  const ref = useRef(null);
  const visible = useInView(ref);
  const base = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const dir = useRef(1);
  const x = useTransform(base, (v) => `${wrap(-25, 0, v)}%`);

  useAnimationFrame((_, delta) => {
    if (reduce || !visible) return;
    const v = velocity.get();
    if (v < 0) dir.current = -1; else if (v > 0) dir.current = 1;
    const boost = Math.min(Math.abs(v) / 250, 4);
    base.set(base.get() + dir.current * -2.2 * (1 + boost) * (delta / 1000));
  });

  const row = (
    <span className="flex shrink-0 items-center">
      {s.items.map((t) => (
        <span key={t} className="flex items-center">
          <span className="px-5 sm:px-8 italic text-[#111]">{t}</span>
          <span aria-hidden className="text-[0.35em] text-[#111]">✦</span>
        </span>
      ))}
    </span>
  );

  return (
    <section ref={ref} aria-label={s.items.join(', ')} className={`${SURFACE[s.surface || 'white']} py-10 sm:py-14 border-y border-[#E5E5E5] overflow-hidden whitespace-nowrap`}>
      <motion.div className={`${storySerif.className} flex w-max uppercase text-[8vw] sm:text-[4.5vw] leading-[1.1]`} style={{ x: reduce ? 0 : x }}>
        {row}{row}{row}{row}
      </motion.div>
    </section>
  );
}

/* ───────────────────────── horizontal lookbook ───────────────────────── */

/**
 * Lookbook ngang: dải ảnh kéo bằng chuột (thả tay trôi theo đà) / vuốt trên điện thoại, hút nhẹ từng ảnh,
 * thanh tiến độ bên dưới. Trang không bị ghim — cuộn dọc vẫn đi tiếp bình thường.
 */
export function HorizontalGallery({ s }) {
  const img = useSiteImages();
  const scroller = useRef(null);
  useDragScroll(scroller);
  const { scrollXProgress } = useScroll({ container: scroller });
  const tone = toneOf(s.surface);

  return (
    <section className={`${SURFACE[s.surface || 'stone']} py-16 sm:py-24 overflow-hidden`}>
      <div className={`${PAD} flex flex-wrap items-end justify-between gap-4 pb-8 sm:pb-10`}>
        <ScrollReveal>
          <p className={`text-[11px] uppercase tracking-[0.14em] mb-7 ${tone === 'light' ? 'text-white/60' : 'text-[#6B6B6B]'}`}>{s.kicker}</p>
          <StoryTitle tone={tone} className="text-[30px] sm:text-[44px]">{s.title}</StoryTitle>
        </ScrollReveal>
        <ScrollReveal delay={0.1} className="flex flex-col items-start sm:items-end gap-3">
          <StoryTagline tone={tone} className="!text-[15px] sm:!text-[18px]">{s.tagline}</StoryTagline>
          <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} />
        </ScrollReveal>
      </div>

      <ScrollReveal y={60}>
        <div ref={scroller}
          className="drag-scroll no-scrollbar overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-proximity scroll-pl-4 sm:scroll-pl-8 lg:scroll-pl-14">
          <div className={`flex w-max items-start gap-4 sm:gap-6 lg:gap-8 ${PAD}`}>
            {s.images.map((im, i) => {
              const wide = i % 3 === 2;                     // xen kẽ khung ngang cho nhịp điệu
              return (
                <figure key={im.slot}
                  className={`group/look shrink-0 snap-start ${wide ? 'w-[80vw] md:w-[min(64vh,52vw)]' : 'w-[66vw] md:w-[min(44vh,36vw)]'} ${i % 2 ? 'md:mt-[6vh]' : ''}`}>
                  <div className={`relative w-full overflow-hidden bg-[#DCD8D0] ${wide ? 'aspect-[4/5] md:aspect-[4/3]' : 'aspect-[4/5]'}`}>
                    <SiteImage src={img(im.slot)} alt={im.alt || ''} draggable={false} fill sizes="(min-width: 768px) 52vw, 80vw"
                      className="object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/look:scale-[1.06]" />
                  </div>
                  <figcaption className={`mt-3 flex justify-between gap-3 text-[11px] uppercase tracking-[0.1em] ${tone === 'light' ? 'text-white' : 'text-[#111]'}`}>
                    <span className="transition-transform duration-500 group-hover/look:translate-x-1">{im.caption}</span>
                    <span className="tabular-nums opacity-60">{String(i + 1).padStart(2, '0')} / {String(s.images.length).padStart(2, '0')}</span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>
      </ScrollReveal>

      <div className={`${PAD} mt-8`}>
        <div className={`h-px w-full ${tone === 'light' ? 'bg-white/20' : 'bg-black/10'}`}>
          <motion.div className={`h-px origin-left ${tone === 'light' ? 'bg-white' : 'bg-[#111]'}`} style={{ scaleX: scrollXProgress }} />
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── featured products ───────────────────────── */

/** Kéo bằng chuột cho 1 khung cuộn ngang (điện thoại dùng vuốt gốc của trình duyệt), có quán tính khi thả. */
function useDragScroll(ref) {
  const dragged = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let down = false; let startX = 0; let startLeft = 0; let lastX = 0; let lastT = 0; let v = 0; let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const release = () => el.classList.remove('is-dragging');
    const glide = () => {
      v *= 0.94;
      el.scrollLeft -= v * 16;
      if (Math.abs(v) > 0.03) raf = requestAnimationFrame(glide); else { raf = 0; release(); }
    };
    const onDown = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      stop();
      down = true; dragged.current = false;
      startX = lastX = e.clientX; startLeft = el.scrollLeft; lastT = performance.now(); v = 0;
    };
    const onMove = (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!dragged.current && Math.abs(dx) > 5) { dragged.current = true; el.classList.add('is-dragging'); }
      if (!dragged.current) return;
      const now = performance.now();
      v = (e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
      el.scrollLeft = startLeft - dx;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      if (!dragged.current) return;
      if (Math.abs(v) > 0.1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) raf = requestAnimationFrame(glide);
      else release();
    };
    // vừa kéo xong thì không tính là bấm vào sản phẩm
    const onClick = (e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('click', onClick, true);
    return () => {
      stop();
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('click', onClick, true);
    };
  }, [ref]);
}

// đo theo bề ngang khung cuộn (cqw, khung là @container) trừ lề 2 bên + khoảng cách → vừa khít:
// điện thoại 1 thẻ (hé thẻ sau) · tablet 2 thẻ · máy tính 3 thẻ
const CARD_W = 'w-[calc(100cqw-64px)] sm:w-[calc((100cqw-64px-32px)/2)] lg:w-[calc((100cqw-112px-64px)/3)]';
const CARD_BG = 'bg-[#EFEDE9]'; // xám ấm nhạt: nền trắng của ảnh sản phẩm hòa vào (mix-blend-multiply)

function ProductSlide({ product }) {
  const [a, b] = product.images || [];
  // mỗi ảnh 1 lớp có nền riêng (isolate) → multiply chỉ hòa với nền khung, không trộn 2 ảnh với nhau
  const layer = `absolute inset-0 isolate ${CARD_BG} transition-[opacity,transform] duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)]`;
  return (
    <Link href={`/products/${product.slug || product._id}`} draggable={false}
      className={`group/card block shrink-0 snap-start ${CARD_W}`}>
      <div className={`relative aspect-[4/5] overflow-hidden ${CARD_BG}`}>
        {a && (
          <div className={`${layer} group-hover/card:scale-[1.04] ${b ? 'group-hover/card:opacity-0' : ''}`}>
            <SiteImage src={a} alt={product.name} draggable={false} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
              className="object-contain mix-blend-multiply p-[7%]" />
          </div>
        )}
        {b && (
          <div aria-hidden className={`${layer} opacity-0 scale-[1.04] group-hover/card:opacity-100 group-hover/card:scale-100`}>
            <SiteImage src={b} alt="" draggable={false} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
              className="object-contain mix-blend-multiply p-[7%]" />
          </div>
        )}
        {/* thanh "View details" trượt lên khi rê chuột */}
        <span className="absolute inset-x-3 bottom-3 z-10 hidden md:flex items-center justify-center bg-white/85 backdrop-blur px-4 py-3 text-[11px] uppercase tracking-[0.1em] text-[#111]
          translate-y-[140%] group-hover/card:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
          View details
        </span>
      </div>
      <div className="mt-4 text-[12px] uppercase tracking-[0.04em] text-[#111]">
        <p className="line-clamp-2 transition-opacity group-hover/card:opacity-60">{product.name}</p>
        <p className="mt-1.5 tabular-nums text-[#555]">{formatVND(product.price)}</p>
      </div>
    </Link>
  );
}

/**
 * Sản phẩm nổi bật: dải ngang kéo bằng chuột (có quán tính) / vuốt trên điện thoại, thanh tiến độ bên dưới.
 * Dữ liệu: API sản phẩm nổi bật (chỉ đọc); nếu ít hơn `min` món thì thêm hàng mới về cho đủ dải.
 */
export function FeaturedCarousel({ s }) {
  const [items, setItems] = useState(null);
  const scroller = useRef(null);
  useDragScroll(scroller);
  const { scrollXProgress } = useScroll({ container: scroller });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await getFeaturedProductsAPI();
        let list = data?.products || [];
        if (list.length < (s.min || 8)) {
          const r = await getProductsAPI({ sort: 'createdAt', order: 'desc', limit: 12 });
          const seen = new Set(list.map((x) => x._id));
          list = [...list, ...(r.data?.products || []).filter((x) => !seen.has(x._id))];
        }
        if (alive) setItems(list.slice(0, s.max || 12));
      } catch {
        if (alive) setItems([]);
      }
    })();
    return () => { alive = false; };
  }, [s.min, s.max]);

  if (items && !items.length) return null;

  return (
    <section className={`${SURFACE[s.surface || 'white']} py-16 sm:py-24 overflow-hidden`}>
      <ScrollReveal className={`${PAD} pb-8 sm:pb-10`}>
        <p className="text-[11px] uppercase tracking-[0.14em] text-[#6B6B6B] mb-7">{s.kicker}</p>
        <StoryTitle className="text-[30px] sm:text-[44px]">{s.title}</StoryTitle>
      </ScrollReveal>

      <ScrollReveal y={60}>
      <div ref={scroller}
        className="@container drag-scroll no-scrollbar overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-proximity scroll-pl-4 sm:scroll-pl-8 lg:scroll-pl-14">
        <div className={`flex w-max gap-5 sm:gap-8 ${PAD}`}>
          {items
            ? items.map((p) => <ProductSlide key={p._id} product={p} />)
            : Array.from({ length: 4 }, (_, i) => (
              <div key={i} className={`shrink-0 ${CARD_W}`}>
                <div className={`aspect-[4/5] ${CARD_BG} animate-pulse`} />
                <div className={`mt-4 h-3 w-2/3 ${CARD_BG}`} />
              </div>
            ))}
        </div>
      </div>
      </ScrollReveal>

      <div className={`${PAD} mt-8`}>
        <div className="h-px w-full bg-black/10">
          <motion.div className="h-px origin-left bg-[#111]" style={{ scaleX: scrollXProgress }} />
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── quad grid ───────────────────────── */

/**
 * 4 ảnh vuông chia 4 góc, tràn sát 2 mép trang, khoảng trắng hình chữ thập ở giữa (tên chương nằm trong dải trắng
 * ngang trên máy tính). Ảnh trôi nhẹ khi cuộn; rê chuột → ảnh phóng nhẹ, 3 ảnh còn lại mờ đi, hiện tên bộ sưu tập.
 */
export function QuadGrid({ s }) {
  const img = useSiteImages();
  const tone = toneOf(s.surface);
  return (
    <section className={`${SURFACE[s.surface || 'white']} relative py-14 md:py-[9vw]`}>
      {/* tên chương: điện thoại nằm trên lưới; máy tính nằm giữa dải trắng ngang */}
      <div className={`${PAD} pb-6 md:p-0 md:absolute md:inset-x-0 md:top-1/2 md:-translate-y-1/2 md:z-10 md:flex md:justify-center md:text-center md:pointer-events-none`}>
        <ScrollReveal>
          <p className={`text-[11px] uppercase tracking-[0.16em] mb-5 ${tone === 'light' ? 'text-white/60' : 'text-[#6B6B6B]'}`}>{s.kicker}</p>
          <StoryTitle tone={tone} className="text-[28px] sm:text-[34px] lg:text-[40px]">{s.title}</StoryTitle>
        </ScrollReveal>
      </div>
      <div className="grid grid-cols-2 gap-x-[3vw] gap-y-[3vw] md:gap-x-[9vw] md:gap-y-[9vw] md:[&:has(.quad:hover)_.quad:not(:hover)]:opacity-50">
        {s.items.map((it, i) => (
          <ScrollReveal key={it.slot} delay={(i % 2) * 0.12} y={50}>
            <Link href={it.href || '/collections'} draggable={false}
              className="quad group/quad relative block aspect-square overflow-hidden transition-opacity duration-500">
              <ParallaxImage src={img(it.slot)} alt={it.title} className="h-full w-full" strength={6} sizes="(min-width: 768px) 45vw, 50vw" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent
                md:opacity-0 md:group-hover/quad:opacity-100 transition-opacity duration-500" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 sm:p-6 text-white
                md:opacity-0 md:translate-y-4 md:group-hover/quad:opacity-100 md:group-hover/quad:translate-y-0
                transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
                <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-white/80">
                  {String(i + 1).padStart(2, '0')} — {it.caption}
                </p>
                <h3 className={`${storySerif.className} uppercase leading-[0.9] text-[22px] sm:text-[44px] mt-1`}>{it.title}</h3>
              </div>
            </Link>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── stacked banners ───────────────────────── */

/** 1 banner trong chồng: dính ở đỉnh màn hình; khi banner sau trượt lên che, banner này lùi nhẹ ra sau và tối dần. */
function StackCard({ it, i, n, progress, reduce }) {
  const img = useSiteImages();
  const last = i === n - 1;
  const range = [i / (n - 1), (i + 1) / (n - 1)];
  const scale = useTransform(progress, range, [1, last ? 1 : 0.9]);
  const shade = useTransform(progress, range, [0, last ? 0 : 0.6]);
  const radius = useTransform(progress, range, [0, last ? 0 : 28]);
  const center = it.align === 'center';
  return (
    <div className="sticky top-0 h-[100svh] min-h-[560px] overflow-hidden">
      <motion.div className="absolute inset-0 overflow-hidden bg-[#222] origin-top"
        style={reduce ? undefined : { scale, borderRadius: radius }}>
        <SiteImage src={img(it.slot)} alt={it.title} draggable={false} fill sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/20" />
        <motion.div className="absolute inset-0 bg-black" style={{ opacity: reduce ? 0 : shade }} />
        <div className={`absolute inset-0 flex flex-col ${PAD} pb-12 sm:pb-16 pt-24 text-white
          ${center ? 'items-center justify-center text-center' : 'justify-end'}`}>
          <p className="text-[11px] uppercase tracking-[0.16em] text-white/80 mb-4">{it.kicker}</p>
          <StoryTitle tone="light" className="text-[36px] sm:text-[56px] lg:text-[72px]">{it.title}</StoryTitle>
          <div className={`mt-4 flex flex-col gap-5 ${center ? 'items-center' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
            <StoryTagline tone="light" className="max-w-[36ch]">{it.tagline}</StoryTagline>
            <StoryLink href={it.href} label={it.label} tone="light" />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Banner xếp tầng: mỗi banner toàn màn hình dính ở đỉnh; cuộn xuống thì banner sau trượt lên phủ banner trước
 * (chỉ dùng sticky + transform, không khóa cuộn). Giảm chuyển động → các banner xếp chồng không thu nhỏ.
 */
export function StackedBanners({ s }) {
  const ref = useRef(null);
  const reduce = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const progress = useSpring(scrollYProgress, SPRING);
  return (
    <section ref={ref} className="relative bg-white">
      {s.items.map((it, i) => (
        <StackCard key={it.slot} it={it} i={i} n={s.items.length} progress={progress} reduce={reduce} />
      ))}
    </section>
  );
}
