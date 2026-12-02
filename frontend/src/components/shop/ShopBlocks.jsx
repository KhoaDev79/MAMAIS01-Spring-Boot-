"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import SiteImage from '@/components/ui/SiteImage';
import { useDragScroll } from '@/hooks/useDragScroll';

/**
 * Vẽ các KHỐI của trang Shop (xem utils/shopLayout.js: danh mục khối, bố cục tự động / admin tự xếp).
 * Máy tính: lưới 4 cột, lề 11vw (ở ShopPage), khe giữa ảnh 1.5vw. Điện thoại: 2 cột.
 */
export const GAP_X = 'gap-x-1.5 sm:gap-x-2 lg:gap-x-[1.5vw]';
/** Tràn hết bề ngang màn hình: âm lề đúng bằng lề của trang Shop (px-1.5 / sm:px-2 / lg:px-[11vw]). */
const BLEED = '-mx-1.5 sm:-mx-2 lg:-mx-[11vw]';
/** Dải 4 ảnh mặc định (bố cục tự động): ảnh dự phòng trong code (lib/siteImages.js). */
const LOOK_KEYS = ['shop.look1', 'shop.look2', 'shop.look3', 'shop.look4'];

/**
 * Ảnh giới thiệu / quảng cáo admin tải lên: bấm mở link (trang trong web hoặc https — trang ngoài mở tab mới),
 * chú thích nhỏ bên dưới (nếu có). `frame` = lớp tạo khung (tỉ lệ / chiều cao).
 * `stretch`: máy tính kéo ảnh cao hết ô lưới chứa nó (khối ảnh dọc cao 2 hàng), chú thích vẫn nằm dưới.
 */
function PromoImage({ image, frame, sizes, alt, stretch = false, preload = false }) {
  const pic = (
    <div className={`relative overflow-hidden bg-[#EBEBEB] ${frame} ${stretch ? 'lg:flex-1 lg:min-h-0' : ''}`}>
      <SiteImage src={image.url} alt={image.caption || alt} fill sizes={sizes} preload={preload}
        className={`object-cover ${image.link ? 'transition-transform duration-700 ease-out group-hover:scale-[1.03]' : ''}`} />
    </div>
  );
  const body = (
    <>
      {pic}
      {image.caption && <p className="mt-3 text-[12px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111]">{image.caption}</p>}
    </>
  );
  const root = stretch ? 'block group lg:h-full lg:flex lg:flex-col' : 'block group';
  if (!image.link) return <div className={root}>{body}</div>;
  if (image.link.startsWith('/')) return <Link href={image.link} className={root}>{body}</Link>;
  return <a href={image.link} target="_blank" rel="noopener noreferrer" className={root}>{body}</a>;
}

/**
 * Ô ảnh lớn 2 cột cạnh 2 thẻ sản phẩm; cao đúng bằng ảnh 4:5 của thẻ bên cạnh (khung ẩn 2 cột cùng khe tạo chiều cao).
 * Admin tự xếp → ảnh tải lên (+ link); bố cục tự động → ảnh thứ 2 của sản phẩm đầu khối (bấm mở sản phẩm).
 */
function FeatureTile({ image, product, preload = false }) {
  const promo = image || { url: product.images?.[1] || product.images?.[0], link: `/products/${product.slug || product._id}` };
  const spacer = <div className={`grid grid-cols-2 ${GAP_X}`} aria-hidden="true"><div className="aspect-[4/5]" /></div>;
  const pic = promo.url && (
    <SiteImage src={promo.url} alt={promo.caption || product?.name || ''} fill sizes="(min-width: 1024px) 50vw, 100vw" preload={preload}
      className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
  );
  const cls = 'col-span-2 self-start block relative overflow-hidden bg-[#EBEBEB] isolate group';
  if (!promo.link) return <div className={cls}>{spacer}{pic}</div>;
  if (promo.link.startsWith('/')) return <Link href={promo.link} aria-label={promo.caption || product?.name} className={cls}>{spacer}{pic}</Link>;
  return <a href={promo.link} target="_blank" rel="noopener noreferrer" className={cls}>{spacer}{pic}</a>;
}

/**
 * Dải kéo ngang: máy tính thấy ~4,4 thẻ (thẻ bị cắt ở mép gợi ý kéo tiếp), kéo bằng chuột có quán tính,
 * điện thoại vuốt (~2,2 thẻ); thẻ hút vào vị trí khi dừng. Nút ‹ › trên máy tính, mờ đi khi tới đầu / cuối.
 */
function ShopRail({ children, prevLabel, nextLabel }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  useDragScroll(ref);
  const update = useCallback(() => {
    const el = ref.current;
    if (el) setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(update); // cũng chạy 1 lần ngay khi gắn → trạng thái nút đúng từ đầu
    ro.observe(el);
    return () => ro.disconnect();
  }, [update]);
  const scrollByPage = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.75, behavior: 'smooth' });
  const arrow = 'h-9 w-9 flex items-center justify-center text-[#111] hover:opacity-60 transition-opacity disabled:opacity-20 disabled:cursor-default';
  return (
    <div>
      <div className="hidden lg:flex justify-end gap-1 mb-3">
        <button type="button" aria-label={prevLabel} onClick={() => scrollByPage(-1)} disabled={edge.start} className={arrow}><ChevronLeft size={20} strokeWidth={1.25} /></button>
        <button type="button" aria-label={nextLabel} onClick={() => scrollByPage(1)} disabled={edge.end} className={arrow}><ChevronRight size={20} strokeWidth={1.25} /></button>
      </div>
      <div ref={ref} onScroll={update}
        className={`drag-scroll no-scrollbar flex ${GAP_X} overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-mandatory`}>
        {children}
      </div>
    </div>
  );
}

/**
 * 1 khối của trang Shop.
 * @param block { type, items: sản phẩm[], images?: [{ url, link, caption }] }
 * @param img hàm lấy ảnh vị trí website (dải 4 ảnh mặc định) · aiSet: id sản phẩm tìm được nhờ AI · t: dịch
 */
export default function ShopBlock({ block, img, aiSet, t, first = false }) {
  const alt = t('shopPage.bannerAlt');
  // first: khối đầu trang (màn hình đầu) → ảnh banner / ô ảnh lớn và 4 thẻ sản phẩm đầu tải ngay, ưu tiên cao (LCP).
  // Các khối sau giữ tải lười (cuộn tới mới tải).
  let eagerCards = first ? 4 : 0;
  const card = (product, { className = '', sizes } = {}) => (
    <div key={product._id} className={`bg-white ${className}`}>
      <ProductCard product={product} aiMatch={aiSet.has(product._id)} tone="studio" fit="contain" imageSizes={sizes}
        preload={eagerCards-- > 0} />
    </div>
  );
  const images = block.images || [];

  switch (block.type) {
    case 'strip': {
      // Dải 4 ảnh sát nhau trên băng nền xám tràn màn hình (ảnh admin tải lên, hoặc ảnh mặc định)
      const list = images.length ? images : LOOK_KEYS.map((k) => ({ url: img(k) }));
      return (
        <div className={`${BLEED} px-1.5 sm:px-2 lg:px-[11vw] py-14 sm:py-20 lg:py-[9vw] bg-[#F5F5F4]`}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-0">
            {list.map((im, i) => (
              <PromoImage preload={first} key={`${im.url}-${i}`} image={im} frame="aspect-[2/3]" sizes="(min-width: 1024px) 25vw, 50vw" alt={`${alt} ${i + 1}`} />
            ))}
          </div>
        </div>
      );
    }
    case 'banner':
      return <PromoImage preload={first} image={images[0]} frame="aspect-[4/5] sm:aspect-[16/7]" sizes="(min-width: 1024px) 80vw, 100vw" alt={alt} />;
    case 'bannerFull':
      return (
        <div className={BLEED}>
          <PromoImage preload={first} image={images[0]} frame="aspect-[4/5] sm:aspect-[16/7]" sizes="100vw" alt={alt} />
        </div>
      );
    case 'duo':
      return (
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${GAP_X} gap-y-6`}>
          {images.map((im, i) => <PromoImage preload={first} key={i} image={im} frame="aspect-[4/5]" sizes="(min-width: 640px) 50vw, 100vw" alt={alt} />)}
        </div>
      );
    case 'trio':
      return (
        <div className={`grid grid-cols-1 sm:grid-cols-3 ${GAP_X} gap-y-6`}>
          {images.map((im, i) => <PromoImage preload={first} key={i} image={im} frame="aspect-[3/4]" sizes="(min-width: 640px) 33vw, 100vw" alt={alt} />)}
        </div>
      );
    case 'rail':
      return (
        <ShopRail prevLabel={t('rail.prev')} nextLabel={t('rail.next')}>
          {block.items.map((p) => card(p, { className: 'snap-start shrink-0 w-[calc((100%-12px)/2.2)] sm:w-[calc((100%-16px)/2.2)] lg:w-[calc((100%-6vw)/4.4)]' }))}
        </ShopRail>
      );
    case 'grid3':
      return (
        // Điện thoại: thẻ đầu to hết bề ngang, 2 thẻ sau chia đôi (không để 3 thẻ to xếp dọc)
        <div className={`grid grid-cols-2 sm:grid-cols-3 ${GAP_X} gap-y-6 sm:gap-y-8`}>
          {block.items.map((p, i) => card(p, i === 0
            ? { className: 'col-span-2 sm:col-span-1', sizes: '(min-width: 640px) 33vw, 100vw' }
            : { sizes: '(min-width: 640px) 33vw, 50vw' }))}
        </div>
      );
    case 'imageProduct':
      // Ảnh nửa trang + 1 sản phẩm lớn; ảnh cao bằng ảnh thẻ sản phẩm (cùng tỉ lệ 4:5)
      return (
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${GAP_X} gap-y-8 items-start`}>
          <PromoImage preload={first} image={images[0]} frame="aspect-[4/5]" sizes="(min-width: 640px) 50vw, 100vw" alt={alt} />
          {card(block.items[0], { sizes: '(min-width: 640px) 50vw, 100vw' })}
        </div>
      );
    case 'tallLeft':
    case 'tallRight': {
      // Ảnh dọc cao 2 cột × 2 hàng + 4 thẻ (2×2). Máy tính: ảnh cao bằng 2 hàng thẻ; điện thoại: ảnh trên, 4 thẻ dưới.
      const left = block.type === 'tallLeft';
      const tile = (
        // Máy tính: ảnh đặt cố định cột 1–2 (trái) hoặc 3–4 (phải), hàng 1–2 → 4 thẻ tự lấp 2×2 ở phần còn lại
        <div key="tile" className={`col-span-2 lg:row-span-2 lg:row-start-1 ${left ? 'lg:col-start-1' : 'lg:col-start-3'}`}>
          <PromoImage preload={first} image={images[0]} frame="aspect-[4/5] lg:aspect-auto" sizes="(min-width: 1024px) 50vw, 100vw" alt={alt} stretch />
        </div>
      );
      return (
        <div className={`grid grid-cols-2 lg:grid-cols-4 ${GAP_X} gap-y-6 lg:gap-y-[3vw]`}>
          {tile}
          {block.items.map((p) => card(p))}
        </div>
      );
    }
    default: {
      // grid1 / grid2 (4 cột), big (2 thẻ lớn), featureLeft / featureRight (ô ảnh lớn + 2 thẻ)
      const big = block.type === 'big';
      // 2 thẻ lớn: máy tính mỗi thẻ nửa trang; điện thoại 2 thẻ cạnh nhau như lưới thường (không to hết màn hình)
      const cards = block.items.map((p) => card(p, big ? { className: 'lg:col-span-2', sizes: '(min-width: 1024px) 50vw, 50vw' } : {}));
      const feature = block.type.startsWith('feature')
        ? <FeatureTile preload={first} key="feature" image={images[0]} product={block.items[0]} /> : null;
      return (
        <div className={`grid grid-cols-2 lg:grid-cols-4 ${GAP_X} gap-y-6 lg:gap-y-[7vw]`}>
          {block.type === 'featureLeft' && feature}
          {cards}
          {block.type === 'featureRight' && feature}
        </div>
      );
    }
  }
}
