"use client";
import Link from 'next/link';
import { collectionHref } from '@/lib/collections';
import SiteImage from '@/components/ui/SiteImage';
import { TEXT, pad3 } from '@/components/blocks/BlockParts';

export const num = (i) => String(i + 1).padStart(2, '0');

/**
 * Lưới bộ sưu tập trên trang /collections — phong cách trang The New: mỗi bộ sưu tập là 1 ảnh lớn,
 * 2 cột ghép sát nhau (1 2 / 3 4 …), không khoảng cách. Tên nằm đè góc dưới ảnh (không chen khoảng trắng giữa các hàng).
 * Số bộ sưu tập lẻ → ảnh cuối trải hết 2 cột (ảnh ngang) để lưới không bị hở.
 */
export default function CollectionGrid({ collections }) {
  const odd = collections.length % 2 === 1;
  return (
    <div className="grid grid-cols-2 gap-0">
      {collections.map((c, i) => {
        const wide = odd && i === collections.length - 1;
        return (
          <Link key={c._id} id={`c-${c._id}`} href={collectionHref(c)} aria-label={c.title}
            className={`group/img scroll-mt-24 relative block overflow-hidden bg-[#EFEDE9] ${wide ? 'col-span-2 aspect-[4/5] sm:aspect-[4/3]' : 'aspect-[2/3]'}`}>
            {/* 4 ảnh đầu (2 hàng) nằm ngay màn hình đầu trên điện thoại → tải ngay */}
            <SiteImage src={c.imageUrl} alt={c.title} fill preload={i < 4}
              sizes={wide ? '(min-width: 1024px) 85vw, 100vw' : '(min-width: 1024px) 42vw, 50vw'}
              className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/img:scale-[1.02]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black/35 to-transparent" />
            <p className={`${TEXT} absolute left-3 right-3 bottom-3 sm:left-5 sm:right-5 sm:bottom-4 uppercase text-white truncate`}>
              {pad3(i + 1)} - {c.title}
            </p>
          </Link>
        );
      })}
    </div>
  );
}
