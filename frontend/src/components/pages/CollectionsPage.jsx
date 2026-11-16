"use client";
import Link from 'next/link';
import { useCollections, useCollectionsLoaded, collectionHref } from '@/lib/collections';

/** Tất cả bộ sưu tập: lưới ảnh dọc + tên bên dưới (cùng kiểu menu COLLECTIONS). */
export default function CollectionsPage() {
  const collections = useCollections();
  const loaded = useCollectionsLoaded();

  return (
    <div className="min-h-screen bg-white pt-24 sm:pt-28 pb-20">
      <div className="px-4 sm:px-6 lg:px-12">
        <h1 className="text-[13px] uppercase tracking-normal text-[#111] mb-6 sm:mb-8">Collections</h1>

        {!loaded ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-3 sm:gap-x-6 gap-y-10">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] bg-[#F5F5F5] animate-pulse" />
            ))}
          </div>
        ) : collections.length === 0 ? (
          <p className="text-[13px] text-[#6B6B6B]">
            Chưa có bộ sưu tập nào. <Link href="/shop" className="underline underline-offset-4 text-[#111]">Xem tất cả sản phẩm</Link>
          </p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-3 sm:gap-x-6 gap-y-10">
            {collections.map((c) => (
              <Link key={c._id} href={collectionHref(c)} className="group block">
                <div className="relative aspect-[3/4] overflow-hidden bg-[#F5F5F5]">
                  <img src={c.imageUrl} alt={c.title} loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                </div>
                <p className="mt-3 text-[12px] sm:text-[13px] uppercase tracking-normal text-[#111]">{c.title}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
