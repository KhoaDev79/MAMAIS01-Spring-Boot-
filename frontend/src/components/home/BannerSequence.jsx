"use client";
import Link from 'next/link';
import { useSiteImages } from '@/lib/siteImages';
import ScrollScaleImage from '@/components/motion/ScrollScaleImage';

/** Tỷ lệ khung theo kiểu bố cục (cố định → không nhảy bố cục khi ảnh đang tải). */
const FRAME = {
  full: 'aspect-[4/5] sm:aspect-[16/10] lg:aspect-[16/9]',
  split: 'aspect-[4/5]',
};

function Frame({ image, layout, motion, href }) {
  const img = useSiteImages();
  const content = (
    <ScrollScaleImage src={img(image.slot)} alt={image.alt} {...motion} className={FRAME[layout]}
      sizes={layout === 'split' ? '(min-width: 768px) 50vw, 100vw' : '100vw'} />
  );
  return href ? <Link href={href} className="block">{content}</Link> : content;
}

/**
 * Chuỗi banner ngay dưới video: các cụm nối liền nhau (không khoảng trắng), mỗi ảnh thu phóng theo cuộn.
 * Dữ liệu: content/homeContent.js (HOME_BANNERS).
 */
export default function BannerSequence({ banners, motion }) {
  return (
    <section aria-label="Banner" className="flex flex-col">
      {banners.filter((b) => b.enabled !== false).map((b) => (
        b.layout === 'split' ? (
          <div key={b.id} className="grid grid-cols-1 md:grid-cols-2">
            {b.images.slice(0, 2).map((image) => (
              <Frame key={image.slot} image={image} layout="split" motion={motion} href={b.href} />
            ))}
          </div>
        ) : (
          <Frame key={b.id} image={b.images[0]} layout="full" motion={motion} href={b.href} />
        )
      ))}
    </section>
  );
}
