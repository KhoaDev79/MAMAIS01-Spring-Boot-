"use client";
/**
 * Skeleton Loading Components
 * Shimmer animation for loading states
 */

/* ─── Base Shimmer Block ─── */
const Shimmer = ({ className = '', style }) => (
  <div aria-hidden="true" style={style} className={`relative overflow-hidden bg-[#F0F0F0] ${className}`}>
    <div 
      className="absolute inset-0 -translate-x-full animate-shimmer"
      style={{
        background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent)',
      }}
    />
  </div>
);

/* ─── Product Card Skeleton ─── */
export const ProductCardSkeleton = () => (
  <div className="group">
    {/* Image placeholder */}
    <Shimmer className="aspect-[3/4] w-full mb-4" />
    {/* Title */}
    <Shimmer className="h-3 w-3/4 mb-2" />
    {/* Price */}
    <Shimmer className="h-3 w-1/3" />
  </div>
);

/* ─── Product Grid Skeleton ─── */
export const ProductGridSkeleton = ({ count = 4, cols = 'grid-cols-2 lg:grid-cols-4' }) => (
  <div className={`grid ${cols} gap-4 sm:gap-6`}>
    {Array.from({ length: count }).map((_, i) => (
      <ProductCardSkeleton key={i} />
    ))}
  </div>
);

/* ─── Category Card Skeleton ─── */
export const CategoryCardSkeleton = () => (
  <div>
    <Shimmer className="aspect-[3/4] w-full mb-3" />
    <Shimmer className="h-3 w-2/3 mx-auto" />
  </div>
);

/* ─── Category Grid Skeleton ─── */
export const CategoryGridSkeleton = ({ count = 4 }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <CategoryCardSkeleton key={i} />
    ))}
  </div>
);

/* ─── Shop Page Filter Skeleton ─── */
export const ShopFilterSkeleton = () => (
  <div className="flex gap-3 mb-8">
    {Array.from({ length: 5 }).map((_, i) => (
      <Shimmer key={i} className="h-8 w-20 rounded-full" />
    ))}
  </div>
);

/* ─── Trang Shop: lưới sản phẩm (đúng lưới 2 / 4 cột, khoảng cách, tỷ lệ ảnh 4:5 như thẻ sản phẩm thật) ─── */
export const ShopGridSkeleton = ({ count = 8 }) => (
  <div role="status" aria-label="Đang tải sản phẩm" className="grid grid-cols-2 lg:grid-cols-4 gap-x-1.5 sm:gap-x-2 lg:gap-x-[1.5vw] gap-y-6 lg:gap-y-[3vw]">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i}>
        <Shimmer className="aspect-[4/5] w-full" />
        <Shimmer className="mt-3 h-2.5 w-2/3" />
        <Shimmer className="mt-2 h-2.5 w-1/4" />
      </div>
    ))}
  </div>
);

/* ─── Trang Shop lúc mới mở: banner 1 màn hình + lưới sản phẩm ─── */
export const ShopPageSkeleton = () => (
  <div className="min-h-screen bg-white">
    <Shimmer className="w-full h-[100svh] min-h-[480px] mb-4" />
    <div className="px-1.5 sm:px-2 lg:px-[1.5vw] py-8"><ShopGridSkeleton /></div>
  </div>
);

/* ─── Trang chi tiết sản phẩm: ảnh lớn bên trái (60%), tên / giá / size / nút bên phải — đúng bố cục trang thật ─── */
export const ProductDetailSkeleton = () => (
  <div role="status" aria-label="Đang tải sản phẩm" className="min-h-screen pt-24 pb-32 bg-white">
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row gap-8 lg:gap-16">
      <div className="w-full lg:w-[60%]"><Shimmer className="aspect-[4/5] w-full" /></div>
      <div className="w-full lg:w-[40%] lg:pt-4">
        <Shimmer className="h-4 w-3/4" />
        <Shimmer className="mt-3 h-4 w-1/3" />
        <div className="mt-10 flex gap-2">{Array.from({ length: 4 }).map((_, i) => <Shimmer key={i} className="h-10 w-12" />)}</div>
        <Shimmer className="mt-8 h-12 w-full" />
        <Shimmer className="mt-3 h-12 w-full" />
        <div className="mt-10 space-y-2">{[100, 90, 95, 60].map((w) => <Shimmer key={w} className="h-2.5" style={{ width: `${w}%` }} />)}</div>
      </div>
    </div>
  </div>
);

export default Shimmer;
