"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import SiteImage from '@/components/ui/SiteImage';
import ScrollScaleImage from '@/components/motion/ScrollScaleImage';
import { getFeaturedProductsAPI, getProductsAPI } from '@/api/productApi';
import { formatVND } from '@/utils/formatCurrency';
import { useDragScroll } from '@/hooks/useDragScroll';
import { storyMono } from '@/components/home/fonts';
import { isVideoUrl } from '@/lib/siteImages';
import { BANNER_MOTION } from '@/content/homeContent';
import { PAD, TEXT, pad3, Media, BlockStrip, heading, useMediaSrc } from './BlockParts';

/**
 * Các khối của trang nội dung (The New, Trang chủ) — danh mục ở lib/pageBlocks.js (BLOCK_TYPES).
 * Mỗi khối nhận `s` = { kicker, title, tagline, notes, items, media, count } và lo phần hiển thị.
 */

/* ───────── ảnh tràn màn hình ───────── */

/** Ảnh / video bìa toàn màn hình (nằm dưới thanh menu trong suốt — xem Header). */
/**
 * `natural` (trang The New): ẢNH bìa hiện trọn theo đúng tỷ lệ gốc — tràn ngang, cao tự nhiên, không cắt.
 * Video (và trang chủ) vẫn khung cao 1 màn hình, cắt vừa khung.
 */
function Hero({ s, first, natural }) {
  const Title = first ? 'h1' : 'h2';
  const srcOf = useMediaSrc();
  const src = srcOf(s.media?.[0]);
  return (
    <section>
      {s.title && <Title className="sr-only">{s.title}</Title>}
      {natural && src && !isVideoUrl(src) ? (
        // width / height chỉ là tỷ lệ tạm lúc ảnh đang tải; tải xong trình duyệt dùng tỷ lệ thật của ảnh (h-auto)
        <SiteImage src={src} alt={s.media?.[0]?.caption || s.title || ''} width={2400} height={1600} sizes="100vw" preload={first}
          className="block w-full h-auto bg-[#EFEDE9]" />
      ) : (
        <Media media={s.media?.[0]} preload={first} alt={s.title} className="h-[100svh] min-h-[480px] !bg-[#111]" />
      )}
      <BlockStrip s={s} />
    </section>
  );
}

/**
 * Ảnh ngang full màn hình. `naturalBanner` (trang chủ, The New): ẢNH tràn ngang, cao theo tỷ lệ gốc — không cắt, không giới hạn.
 * Video vẫn khung cao 1 màn hình.
 */
function Banner({ s, naturalBanner }) {
  const srcOf = useMediaSrc();
  const src = srcOf(s.media?.[0]);
  return (
    <section>
      {s.title && <h2 className="sr-only">{s.title}</h2>}
      {naturalBanner && src && !isVideoUrl(src) ? (
        <SiteImage src={src} alt={s.media?.[0]?.caption || s.title || ''} width={2400} height={1350} sizes="100vw"
          className="block w-full h-auto bg-[#EFEDE9]" />
      ) : (
        <Media media={s.media?.[0]} alt={s.title} className="h-[100svh] min-h-[560px]" />
      )}
      <BlockStrip s={s} />
    </section>
  );
}

/** Banner thu nhỏ khi cuộn (như trang chủ): 1 ảnh ngang / 2 ảnh dọc cạnh nhau. */
function ScaleFull({ s }) {
  const srcOf = useMediaSrc();
  return (
    <section>
      <ScrollScaleImage src={srcOf(s.media?.[0])} alt={s.title || ''} {...BANNER_MOTION} sizes="100vw"
        className="aspect-[4/5] sm:aspect-[16/10] lg:aspect-[16/9]" />
      <BlockStrip s={s} />
    </section>
  );
}

function ScaleSplit({ s }) {
  const srcOf = useMediaSrc();
  return (
    <section>
      <div className="grid grid-cols-1 md:grid-cols-2">
        {(s.media || []).slice(0, 2).map((m, i) => (
          <ScrollScaleImage key={i} src={srcOf(m)} alt={m.caption || ''} {...BANNER_MOTION}
            sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[4/5]" />
        ))}
      </div>
      <BlockStrip s={s} captions />
    </section>
  );
}

/* ───────── lưới ảnh ghép (ảnh dọc 3:4 sát nhau, tràn ngang) ───────── */

const GRID = {
  grid2: { cols: 'grid-cols-2', sizes: '50vw' },
  grid3: { cols: 'grid-cols-3', sizes: '33vw' },
  grid4: { cols: 'grid-cols-2 md:grid-cols-4', sizes: '(min-width: 768px) 25vw, 50vw' },
};

function Grid({ s, type }) {
  const g = GRID[type];
  return (
    <section>
      {s.title && <h2 className="sr-only">{s.title}</h2>}
      <div className={`grid ${g.cols}`}>
        {(s.media || []).map((m, i) => <Media key={i} media={m} sizes={g.sizes} className="aspect-[3/4]" />)}
      </div>
      <BlockStrip s={s} captions />
    </section>
  );
}

/* ───────── ảnh trong lề ───────── */

/** 1 ảnh dọc lẻ thật lớn (máy tính: rộng ~86% màn hình), 2 bên để trắng; dưới ảnh 1 dòng chú thích thẳng mép ảnh. */
function Portrait({ s }) {
  const m = s.media?.[0];
  return (
    <section className="px-3 sm:px-[6.75vw] pt-3 sm:pt-5 pb-14 sm:pb-20">
      {s.title && <h2 className="sr-only">{s.title}</h2>}
      <Media media={m} sizes="(min-width: 640px) 87vw, 100vw" className="aspect-[3/4]" />
      {(m?.caption || s.title) && (
        <p className={`${TEXT} mt-3 sm:mt-4 uppercase text-[#111]`}>{pad3(1)} - {m?.caption || s.title}</p>
      )}
    </section>
  );
}

/** Banner ngang nằm trong lề. */
function BannerInset({ s }) {
  return (
    <section className={`${PAD} pt-3 sm:pt-5`}>
      {s.title && <h2 className="sr-only">{s.title}</h2>}
      <Media media={s.media?.[0]} sizes="100vw" className="aspect-[4/5] sm:aspect-[16/9]" />
      <BlockStrip s={s} className="!px-0" />
    </section>
  );
}

/** 2 ảnh dọc cạnh nhau, trong lề, có khoảng hở. */
function Pair({ s }) {
  return (
    <section className={`${PAD} pt-3 sm:pt-5`}>
      {s.title && <h2 className="sr-only">{s.title}</h2>}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {(s.media || []).slice(0, 2).map((m, i) => <Media key={i} media={m} sizes="50vw" className="aspect-[3/4]" />)}
      </div>
      <BlockStrip s={s} captions className="!px-0" />
    </section>
  );
}

/* ───────── ảnh + chữ ───────── */

/** Cột chữ: nhãn, tiêu đề, câu giới thiệu, mô tả, danh sách đánh số. */
function TextColumn({ s, center = false }) {
  const items = (s.items || []).filter(Boolean);
  return (
    <div className={`${TEXT} text-[#111] ${center ? 'text-center' : ''}`}>
      {s.kicker && <p className="uppercase text-[#7A7A7A]">{s.kicker}</p>}
      {s.title && <h2 className="uppercase">{s.title}</h2>}
      {s.tagline && <p className="mt-4 text-[#3A3A3A]">{s.tagline}</p>}
      {(s.notes || []).map((t, i) => <p key={i} className="text-[#3A3A3A]">{t}</p>)}
      {items.length > 0 && (
        <ul className="mt-4 uppercase">{items.map((t, i) => <li key={i}>{pad3(i + 1)} - {t}</li>)}</ul>
      )}
    </div>
  );
}

/** Nửa ảnh dọc tràn mép + nửa chữ canh giữa theo chiều dọc; `right` = ảnh bên phải. */
function Split({ s, right = false }) {
  return (
    <section className="grid md:grid-cols-2 md:items-center">
      <Media media={s.media?.[0]} sizes="(min-width: 768px) 50vw, 100vw" alt={s.title}
        className={`aspect-[3/4] ${right ? 'md:order-2' : ''}`} />
      <div className={`${PAD} py-8 md:px-[8%] md:py-0`}><TextColumn s={s} /></div>
    </section>
  );
}

/** Đoạn chữ canh giữa (không ảnh). */
function TextBlock({ s }) {
  return (
    <section className={`${PAD} py-16 sm:py-24`}>
      <div className="mx-auto max-w-[560px]"><TextColumn s={s} center /></div>
    </section>
  );
}

/* ───────── sản phẩm nổi bật: 1 dòng vuốt ngang ───────── */

// Nền ảnh sản phẩm giống trang Shop (globals.css: xám studio nhạt chuyển màu); ảnh nền trắng hòa vào nhờ mix-blend-multiply
const CARD_BG = 'bg-studio';
// bề rộng 1 thẻ: luôn hé 1 phần thẻ kế tiếp → khách biết vuốt được
const CARD_W = 'w-[42vw] md:w-[29vw] lg:w-[22vw]';

function ProductCard({ product, index }) {
  const [a, b] = product.images || [];
  const sizes = '(min-width: 1024px) 22vw, (min-width: 768px) 29vw, 42vw';
  // mỗi ảnh 1 lớp có nền riêng (isolate) → multiply chỉ hòa với nền khung, không trộn 2 ảnh với nhau (như thẻ trang Shop)
  const layer = `absolute inset-0 isolate ${CARD_BG} transition-opacity duration-500`;
  return (
    <Link href={`/products/${product.slug || product._id}`} draggable={false} className={`group block shrink-0 snap-start ${CARD_W}`}>
      <div className={`relative ${CARD_BG} aspect-[3/4] overflow-hidden`}>
        {a && (
          <div className={`${layer} ${b ? 'group-hover:opacity-0' : ''}`}>
            <SiteImage src={a} alt={product.name} fill sizes={sizes} className="object-contain mix-blend-multiply" />
          </div>
        )}
        {b && (
          <div aria-hidden="true" className={`${layer} opacity-0 group-hover:opacity-100`}>
            <SiteImage src={b} alt="" fill sizes={sizes} className="object-contain mix-blend-multiply" />
          </div>
        )}
      </div>
      <div className={`${TEXT} pt-3 pb-5 uppercase text-[#111]`}>
        <p className="line-clamp-1 underline-offset-4 group-hover:underline">{pad3(index + 1)} - {product.name}</p>
        <p className="tabular-nums text-[#6A6A6A]">{formatVND(product.price)}</p>
      </div>
    </Link>
  );
}

/** Sản phẩm nổi bật (API chỉ đọc); ít hơn `count` món thì thêm hàng mới về cho đủ dải. */
function Products({ s }) {
  const [items, setItems] = useState(null);
  const max = s.count || 12;
  const scroller = useRef(null);
  useDragScroll(scroller);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await getFeaturedProductsAPI();
        let list = data?.products || [];
        if (list.length < max) {
          const r = await getProductsAPI({ sort: 'createdAt', order: 'desc', limit: max });
          const seen = new Set(list.map((x) => x._id));
          list = [...list, ...(r.data?.products || []).filter((x) => !seen.has(x._id))];
        }
        if (alive) setItems(list.slice(0, max));
      } catch {
        if (alive) setItems([]);
      }
    })();
    return () => { alive = false; };
  }, [max]);

  if (items && !items.length) return null;

  return (
    // data-nav-solid: ảnh sản phẩm nền sáng → thanh menu giữ nền trắng khi đi qua
    <section data-nav-solid className="pb-10 sm:pb-16">
      {s.title && <h2 className="sr-only">{s.title}</h2>}
      <BlockStrip s={s} />
      {/* lề 2 bên = lề dải chữ; scroll-pl giữ thẻ đầu thẳng lề khi hút vào vị trí */}
      <div ref={scroller} className="drag-scroll no-scrollbar overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-pl-3 sm:scroll-pl-5">
        <div className={`flex w-max gap-3 sm:gap-4 ${PAD}`}>
          {items
            ? items.map((p, i) => <ProductCard key={p._id} product={p} index={i} />)
            : Array.from({ length: 5 }, (_, i) => (
              <div key={i} className={`shrink-0 ${CARD_W}`}>
                <div className={`aspect-[3/4] ${CARD_BG}`} />
                <div className="h-14" />
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}

/* ───────── đăng ký ───────── */

const RENDER = {
  hero: Hero,
  banner: Banner,
  scaleFull: ScaleFull,
  scaleSplit: ScaleSplit,
  grid2: Grid,
  grid3: Grid,
  grid4: Grid,
  portrait: Portrait,
  bannerInset: BannerInset,
  pair: Pair,
  split: Split,
  splitRight: (props) => <Split {...props} right />,
  text: TextBlock,
  products: Products,
};

/**
 * Hiển thị chuỗi khối (đã lọc khối ẩn — xem usePageLayout). Khối đầu tiên có tiêu đề là h1 của trang.
 * `label`: tên vùng cho trình đọc màn hình.
 */
/** `naturalHero`: ảnh bìa (khối hero) hiện theo tỷ lệ gốc, không giới hạn chiều cao (trang The New). */
/** `naturalBanner`: khối banner hiện theo tỷ lệ gốc, tràn ngang, không giới hạn chiều cao (trang chủ, The New). */
export default function PageBlocks({ blocks, label, id, naturalHero = false, naturalBanner = false }) {
  return (
    <div id={id} aria-label={label} className={`${storyMono.className} bg-white text-[#111] antialiased`}>
      {blocks.map((s, i) => {
        const Block = RENDER[s.type];
        return Block ? <Block key={`${i}-${s.type}`} s={s} type={s.type} first={i === 0} natural={naturalHero} naturalBanner={naturalBanner} /> : null;
      })}
    </div>
  );
}

