"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  motion, useAnimationFrame, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, useVelocity,
} from 'framer-motion';
import { useSiteImages } from '@/lib/siteImages';
import { getFeaturedProductsAPI, getProductsAPI } from '@/api/productApi';
import { formatVND } from '@/utils/formatCurrency';
import MaskText from '@/components/motion/MaskText';
import ScrollReveal from '@/components/motion/ScrollReveal';
import { display } from '@/components/home/fonts';
import { StoryTitle, StoryTagline, StoryLink, SURFACE, toneOf } from './StoryParts';

/**
 * Các bố cục "động" của trang /the-new (đăng ký trong FashionStorytelling):
 * intro (ảnh mở rộng khi cuộn) · marquee (chữ chạy theo tốc độ cuộn) · horizontal (lookbook trượt ngang khi cuộn dọc)
 * · products (sản phẩm nổi bật kéo / vuốt ngang) · statement (lời kêu gọi mua sắm cuối trang).
 * Chỉ transform / opacity / clip-path → không xô lệch bố cục. Giảm chuyển động → bản tĩnh.
 */

const PAD = 'px-4 sm:px-8 lg:px-14';
const EASE = [0.22, 1, 0.36, 1];
const SPRING = { stiffness: 140, damping: 32, mass: 0.35 };

/** true khi màn hình ≥ `px` (cập nhật khi đổi kích thước). Lần render đầu = false (khớp server). */
function useMinWidth(px) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    const on = () => setOk(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [px]);
  return ok;
}

/* ───────────────────────── intro ───────────────────────── */

/**
 * Mở đầu: chữ THE NEW đen cực lớn trên nền trắng, ảnh nằm trong 1 "cửa sổ" bo góc phía dưới; cuộn xuống → cửa sổ
 * mở rộng tràn màn hình, "nuốt" dần dòng chữ, rồi tagline trắng hiện ra. Section cao 240vh, phần nhìn thấy được ghim.
 */
export function IntroReveal({ s }) {
  const img = useSiteImages();
  const reduce = useReducedMotion();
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
    <h1 className={`${display.className} uppercase leading-[0.8] tracking-[-0.03em] text-[24vw] md:text-[17vw] text-[#111]`}>
      <MaskText text={s.title} animateOnMount delay={0.15} stagger={0.12} />
    </h1>
  );

  if (reduce) {
    return (
      <section className="bg-white pt-[14vh]">
        <div className={`${PAD} text-center`}>
          <p className="text-[12px] uppercase tracking-[0.16em] text-[#6B6B6B] mb-4">{s.kicker}</p>
          {title}
          <StoryTagline className="mt-4">{s.tagline}</StoryTagline>
        </div>
        <img src={src} alt={alt} className="mt-10 h-[80svh] w-full object-cover" />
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
          <motion.img src={src} alt={alt} draggable={false} fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover" style={{ scale: imgScale }} />
          <motion.div className="absolute inset-0 bg-black" style={{ opacity: shade }} />
        </motion.div>

        <motion.div className={`absolute inset-x-0 bottom-0 ${PAD} pb-10 sm:pb-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white`}
          style={{ opacity: tagOpacity, y: tagY }}>
          <h2 className={`${display.className} uppercase text-[44px] sm:text-[72px] leading-[0.9]`}>{s.title}</h2>
          <div className="sm:text-right">
            <StoryTagline tone="light">{s.tagline}</StoryTagline>
            <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-white/70">{s.kicker}</p>
          </div>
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

/** 1 hàng chữ chạy vô tận; cuộn trang càng nhanh chữ chạy càng nhanh, cuộn lên → đổi chiều. */
function MarqueeRow({ items, baseVelocity, outline = false }) {
  const reduce = useReducedMotion();
  const base = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 });
  const factor = useTransform(velocity, [0, 1000], [0, 4], { clamp: false });
  const dir = useRef(1);
  const x = useTransform(base, (v) => `${wrap(-25, 0, v)}%`);

  useAnimationFrame((_, delta) => {
    if (reduce) return;
    const f = factor.get();
    if (f < 0) dir.current = -1; else if (f > 0) dir.current = 1;
    let move = dir.current * baseVelocity * (delta / 1000);
    move += move * Math.abs(f);
    base.set(base.get() + move);
  });

  const row = (
    <span className="flex shrink-0 items-center">
      {items.map((t) => (
        <span key={t} className="flex items-center">
          <span className={`px-5 sm:px-8 transition-colors duration-300 ${outline
            ? 'text-transparent [-webkit-text-stroke:1px_#111] hover:text-[#111]'
            : 'text-[#111] italic hover:text-transparent hover:[-webkit-text-stroke:1px_#111]'}`}>
            {t}
          </span>
          <span aria-hidden className="text-[0.35em] text-[#111]">✦</span>
        </span>
      ))}
    </span>
  );

  return (
    <div className="overflow-hidden whitespace-nowrap">
      <motion.div className={`${display.className} flex w-max uppercase text-[13vw] sm:text-[9vw] leading-[1.05]`} style={{ x: reduce ? 0 : x }}>
        {row}{row}{row}{row}
      </motion.div>
    </div>
  );
}

export function Marquee({ s }) {
  return (
    <section aria-label={s.items.join(', ')} className={`${SURFACE[s.surface || 'white']} py-10 sm:py-16 border-y border-[#E5E5E5]`}>
      <MarqueeRow items={s.items} baseVelocity={-2.2} />
      <MarqueeRow items={[...s.items].reverse()} baseVelocity={2.2} outline />
    </section>
  );
}

/* ───────────────────────── horizontal lookbook ───────────────────────── */

/**
 * Lookbook ngang. Máy tính / tablet ngang: section được ghim, cuộn dọc → dải ảnh trượt ngang (kèm lò xo cho mượt).
 * Điện thoại (hoặc giảm chuyển động): dải ảnh vuốt ngang tự nhiên, có hút từng ảnh.
 */
export function HorizontalGallery({ s }) {
  const img = useSiteImages();
  const reduce = useReducedMotion();
  const desktop = useMinWidth(768);
  const outer = useRef(null);
  const track = useRef(null);
  const [dist, setDist] = useState(0);
  const distRef = useRef(0);
  const pinned = desktop && !reduce;
  const tone = toneOf(s.surface);

  useEffect(() => {
    if (!pinned || !track.current) { distRef.current = 0; setDist(0); return undefined; }
    const measure = () => {
      distRef.current = Math.max(0, track.current.scrollWidth - window.innerWidth);
      setDist(distRef.current);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track.current);
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, [pinned]);

  const { scrollYProgress } = useScroll({ target: outer, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, SPRING);
  const x = useTransform(p, (v) => -v * distRef.current);
  const bar = useTransform(p, [0, 1], [0, 1]);

  const head = (
    <div className={`${PAD} flex flex-wrap items-end justify-between gap-4 pb-6 sm:pb-8`}>
      <div>
        <p className={`text-[11px] uppercase tracking-[0.14em] mb-3 ${tone === 'light' ? 'text-white/60' : 'text-[#6B6B6B]'}`}>{s.kicker}</p>
        <StoryTitle tone={tone} className="text-[40px] sm:text-[72px]">{s.title}</StoryTitle>
      </div>
      <div className="flex flex-col items-start sm:items-end gap-3">
        <StoryTagline tone={tone} className="!text-[15px] sm:!text-[18px]">{s.tagline}</StoryTagline>
        <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} />
      </div>
    </div>
  );

  const frames = s.images.map((im, i) => {
    const wide = i % 3 === 2;                     // xen kẽ khung ngang cho nhịp điệu
    return (
      <figure key={im.slot}
        className={`group/look shrink-0 snap-start ${wide ? 'w-[80vw] md:w-[64vh]' : 'w-[66vw] md:w-[44vh]'} ${i % 2 ? 'md:mt-[6vh]' : ''}`}>
        <div className={`relative w-full overflow-hidden bg-[#DCD8D0] ${wide ? 'aspect-[4/5] md:aspect-[4/3]' : 'aspect-[4/5]'}`}>
          <img src={img(im.slot)} alt={im.alt || ''} draggable={false} loading="lazy" decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/look:scale-[1.06]" />
        </div>
        <figcaption className={`mt-3 flex justify-between gap-3 text-[11px] uppercase tracking-[0.1em] ${tone === 'light' ? 'text-white' : 'text-[#111]'}`}>
          <span className="transition-transform duration-500 group-hover/look:translate-x-1">{im.caption}</span>
          <span className="tabular-nums opacity-60">{String(i + 1).padStart(2, '0')} / {String(s.images.length).padStart(2, '0')}</span>
        </figcaption>
      </figure>
    );
  });

  if (!pinned) {
    return (
      <section ref={outer} className={`relative ${SURFACE[s.surface || 'stone']} py-16 sm:py-24`}>
        {head}
        <div className={`no-scrollbar overflow-x-auto overflow-y-hidden snap-x snap-mandatory scroll-pl-4 sm:scroll-pl-8 overscroll-x-contain`}>
          <div ref={track} className={`flex w-max gap-3 sm:gap-5 ${PAD}`}>{frames}</div>
        </div>
      </section>
    );
  }

  return (
    <section ref={outer} className={`relative ${SURFACE[s.surface || 'stone']}`} style={{ height: `calc(100svh + ${dist}px)` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden flex flex-col justify-center pt-14">
        {head}
        <motion.div ref={track} className={`flex w-max items-start gap-6 lg:gap-8 ${PAD}`} style={{ x, willChange: 'transform' }}>
          {frames}
        </motion.div>
        <div className={`${PAD} mt-8`}>
          <div className={`h-px w-full ${tone === 'light' ? 'bg-white/20' : 'bg-black/10'}`}>
            <motion.div className={`h-px origin-left ${tone === 'light' ? 'bg-white' : 'bg-[#111]'}`} style={{ scaleX: bar }} />
          </div>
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
            <img src={a} alt={product.name} draggable={false} loading="lazy" decoding="async"
              className="h-full w-full object-contain mix-blend-multiply p-[7%]" />
          </div>
        )}
        {b && (
          <div aria-hidden className={`${layer} opacity-0 scale-[1.04] group-hover/card:opacity-100 group-hover/card:scale-100`}>
            <img src={b} alt="" draggable={false} loading="lazy" decoding="async"
              className="h-full w-full object-contain mix-blend-multiply p-[7%]" />
          </div>
        )}
        {/* thanh "Xem chi tiết" trượt lên khi rê chuột */}
        <span className="absolute inset-x-3 bottom-3 z-10 hidden md:flex items-center justify-center bg-white/85 backdrop-blur px-4 py-3 text-[11px] uppercase tracking-[0.1em] text-[#111]
          translate-y-[140%] group-hover/card:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
          Xem chi tiết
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
  const bar = useSpring(scrollXProgress, { stiffness: 200, damping: 34 });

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
        <p className="text-[11px] uppercase tracking-[0.14em] text-[#6B6B6B] mb-5">{s.kicker}</p>
        <StoryTitle className="text-[40px] sm:text-[72px]">{s.title}</StoryTitle>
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
          <motion.div className="h-px origin-left bg-[#111]" style={{ scaleX: bar }} />
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── statement CTA ───────────────────────── */

/**
 * Lời kết cực lớn ("SHOP / THE NEW"): 2 dòng trôi ngược chiều khi cuộn; rê chuột → chữ viền được tô đặc dần
 * từ trái sang, nút tròn bật ra. Điện thoại: chữ đặc sẵn.
 */
export function StatementCTA({ s }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const p = useSpring(scrollYProgress, SPRING);
  const xa = useTransform(p, [0, 1], ['12%', '-12%']);
  const xb = useTransform(p, [0, 1], ['-12%', '12%']);

  return (
    <section ref={ref} className={`${SURFACE[s.surface || 'white']} relative overflow-hidden py-[14vh] sm:py-[18vh]`}>
      <Link href={s.href} aria-label={s.label} className="group/cta block">
        {s.lines.map((line, i) => (
          <motion.div key={line} style={{ x: reduce ? 0 : (i % 2 ? xb : xa) }}
            className={`${display.className} relative whitespace-nowrap text-center uppercase leading-[0.86] tracking-[-0.02em] text-[21vw] md:text-[17vw]`}>
            <span className="block text-[#111] md:text-transparent md:[-webkit-text-stroke:1.5px_#111]">{line}</span>
            <span aria-hidden
              className="absolute inset-0 hidden md:block text-[#111] [clip-path:inset(0_100%_0_0)] group-hover/cta:[clip-path:inset(0_0%_0_0)] transition-[clip-path] duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]"
              style={{ transitionDelay: `${i * 90}ms` }}>
              {line}
            </span>
          </motion.div>
        ))}
        <span className="mx-auto mt-10 flex w-max items-center rounded-full bg-[#111] px-7 py-4 text-[12px] uppercase tracking-[0.12em] text-white
          transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cta:scale-110">
          {s.label}
        </span>
      </Link>
    </section>
  );
}
