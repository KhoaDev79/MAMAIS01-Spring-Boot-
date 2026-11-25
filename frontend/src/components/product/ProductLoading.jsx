'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import Shimmer, { ProductDetailSkeleton } from '@/components/ui/Skeleton';
import { formatVND } from '@/utils/formatCurrency';
import { getPreview } from '@/lib/productPreview';

/**
 * Trạng thái đang tải của trang sản phẩm. Vừa bấm từ thẻ sản phẩm → hiện NGAY ảnh thẻ (đã có trong cache), tên, giá
 * đúng vị trí trên trang thật; phần còn lại là khung xương. Mở thẳng link (không có dữ liệu thẻ) → khung xương như cũ.
 * Bố cục khớp từng px với ProductDetailPage → dữ liệu về không xê dịch.
 */
export default function ProductLoading() {
  const { slug } = useParams();
  const [p] = useState(() => getPreview(slug));
  if (!p?.cardSrc) return <ProductDetailSkeleton />;

  return (
    <div role="status" aria-label="Đang tải sản phẩm" className="min-h-screen pt-24 pb-32 bg-white text-black">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 relative">
          <div className="w-full lg:w-[60%] flex flex-col gap-1">
            <div className="relative w-full aspect-[4/5] overflow-hidden bg-[#FAFAFA]">
              {/* eslint-disable-next-line @next/next/no-img-element -- đúng link ảnh thẻ đã tải, lấy từ cache */}
              <img src={p.cardSrc} alt={p.name} className="absolute inset-0 h-full w-full object-cover" />
            </div>
            {/* chừa chỗ các ảnh sau (điện thoại: ảnh xếp chồng trên phần tên → tên không bị đẩy xuống khi trang thật vẽ) */}
            {Array.from({ length: Math.max(0, (p.imageCount || 1) - 1) }).map((_, i) => (
              <div key={i} className="w-full aspect-[4/5] bg-[#FAFAFA]" />
            ))}
          </div>
          <div className="w-full lg:w-[40%]">
            <div className="lg:sticky lg:top-28">
              <div className="mb-8">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <h1 className="text-[16px] sm:text-xl lg:text-2xl font-bold uppercase tracking-tight text-black">{p.name}</h1>
                </div>
                <div className="flex items-center gap-4 text-[12px] sm:text-sm text-gray-700 font-medium">
                  <span>{formatVND(p.price)}</span>
                  {p.originalPrice > p.price && <span className="line-through text-gray-400">{formatVND(p.originalPrice)}</span>}
                </div>
              </div>
              <div className="flex gap-2">{Array.from({ length: 4 }).map((_, i) => <Shimmer key={i} className="h-10 w-12" />)}</div>
              <Shimmer className="mt-8 h-12 w-full" />
              <Shimmer className="mt-3 h-12 w-full" />
              <div className="mt-10 space-y-2">{[100, 90, 95, 60].map((w) => <Shimmer key={w} className="h-2.5" style={{ width: `${w}%` }} />)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
