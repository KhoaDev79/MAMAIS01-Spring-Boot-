"use client";
/**
 * Skeleton Loading Components
 * Shimmer animation for loading states
 */

/* ─── Base Shimmer Block ─── */
const Shimmer = ({ className = '' }) => (
  <div className={`relative overflow-hidden bg-[#F0F0F0] ${className}`}>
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

export default Shimmer;
