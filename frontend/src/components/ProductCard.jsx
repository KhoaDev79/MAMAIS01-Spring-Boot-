"use client";
import Link from 'next/link';
import { motion } from 'framer-motion';
import { formatVND } from '@/utils/formatCurrency';
import useAuthStore from '@/store/useAuthStore';
import { useState } from 'react';

const ProductCard = ({ product, aiMatch = false }) => {
  const { isInWishlist, toggleWishlist, token } = useAuthStore();
  const inWishlist = isInWishlist(product._id);
  const [isHovered, setIsHovered] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const SIZE_ORDER = { 'S': 1, 'M': 2, 'L': 3, 'XL': 4, 'XXL': 5 };
  
  const handleNextImage = (e) => {
    e.preventDefault();
    if (product.images?.length > 1) {
      setCurrentImageIndex((prev) => (prev + 1) % product.images.length);
    }
  };

  const handlePrevImage = (e) => {
    e.preventDefault();
    if (product.images?.length > 1) {
      setCurrentImageIndex((prev) => (prev - 1 + product.images.length) % product.images.length);
    }
  };


  const handleWishlist = (e) => {
    e.preventDefault();
    if (!token) return;
    toggleWishlist(product._id);
  };

  const hasSecondImage = product.images?.length > 1;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="group h-full bg-white flex flex-col"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link href={`/products/${product.slug || product._id}`} className="block relative h-full flex flex-col">
        {/* Product image container */}
        <div className="aspect-[4/5] w-full bg-white relative overflow-hidden flex-shrink-0">
          <img
            src={product.images?.[currentImageIndex] || 'https://via.placeholder.com/400x533?text=NO+IMAGE'}
            alt={product.name}
            className="w-full h-full object-cover hover:scale-105 transition-transform duration-700 cursor-pointer"
            loading="lazy"
          />

          {/* Tìm kiếm thông minh: sản phẩm tìm được nhờ AI (theo ý nghĩa mô tả, không khớp tên) */}
          {aiMatch && (
            <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 bg-white/90 backdrop-blur-sm px-2 py-1 text-[10px] font-semibold uppercase text-[#111]">
              <span aria-hidden="true">✦</span> Gợi ý AI
            </span>
          )}

          {/* Sold Out Overlay */}
          {product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) === 0 && isHovered && (
            <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px] flex items-center justify-center z-10 transition-all duration-300 pointer-events-none">
              <span className="text-black font-black text-sm tracking-normal uppercase">
                SOLD OUT
              </span>
            </div>
          )}

          {/* Top Right Bookmark Icon */}
          <div
            role="button"
            tabIndex={0}
            onClick={handleWishlist}
            className="absolute top-3 right-3 md:top-4 md:right-4 text-black opacity-40 hover:opacity-100 transition-opacity z-10 p-1 cursor-pointer"
          >
            {inWishlist ? (
              <svg className="w-2.5 h-2.5 md:w-3 md:h-3" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
              </svg>
            ) : (
              <svg className="w-2.5 h-2.5 md:w-3 md:h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
              </svg>
            )}
          </div>
          {hasSecondImage && isHovered && (
            <>
              <div role="button" tabIndex={0} className="absolute left-2 top-1/2 -translate-y-1/2 text-black opacity-50 hover:opacity-100 z-10 p-2 cursor-pointer" onClick={(e) => { e.preventDefault(); handlePrevImage(e); }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
              </div>
              <div role="button" tabIndex={0} className="absolute right-2 top-1/2 -translate-y-1/2 text-black opacity-50 hover:opacity-100 z-10 p-2 cursor-pointer" onClick={(e) => { e.preventDefault(); handleNextImage(e); }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </div>
            </>
          )}
        </div>

        {/* Info */}
        <div className="pt-4 pb-6 px-4 text-center flex-1 flex flex-col justify-start">
          <h3 className="text-[11px] font-bold text-black uppercase tracking-normal line-clamp-1" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
            {product.name}
          </h3>

          <div className="relative h-8 mt-2 w-full">
            {/* Default State */}
            <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${isHovered ? 'opacity-0' : 'opacity-100'}`}>
              <span className="text-[10px] font-bold text-black tracking-normal">
                {formatVND(product.price)}
              </span>
            </div>
            
            {/* Hover State */}
            <div className={`absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-300 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
              {product.variants?.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 text-[9px] text-black uppercase tracking-normal mb-1.5">
                  {[...new Set(product.variants.map(v => v.size))]
                    .sort((a, b) => (SIZE_ORDER[a] || 99) - (SIZE_ORDER[b] || 99))
                    .map(size => (
                      <span key={size}>{size}</span>
                  ))}
                </div>
              )}
              <span className="text-[10px] font-bold text-black tracking-normal">
                {formatVND(product.price)}
              </span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};

export default ProductCard;
