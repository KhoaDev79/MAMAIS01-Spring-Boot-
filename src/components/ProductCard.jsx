"use client";
import Link from 'next/link';;
import { motion } from 'framer-motion';
import { formatVND } from '@/utils/formatCurrency';
import useAuthStore from '@/store/useAuthStore';
import useCart from '@/hooks/useCart';
import Modal from '@/components/ui/Modal';
import Logo from '@/components/ui/Logo';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const ProductCard = ({ product }) => {
  const router = useRouter();
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist, token } = useAuthStore();
  const inWishlist = isInWishlist(product._id);
  const [isHovered, setIsHovered] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalImageIndex, setModalImageIndex] = useState(0);
  const [isGuestMode, setIsGuestMode] = useState(false);

  useEffect(() => {
    if (document.cookie.includes('guestMode=true')) {
      setIsGuestMode(true);
    }
  }, []);

  const handleImageClick = (e) => {
    if (isGuestMode) return;
    e.preventDefault();
    setModalImageIndex(0);
    setIsModalOpen(true);
  };

  const SIZE_ORDER = { 'S': 1, 'M': 2, 'L': 3, 'XL': 4, 'XXL': 5 };
  
  const firstVariant = product.variants?.[0];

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

  const handleQuickAdd = (e) => {
    e.preventDefault();
    if (!firstVariant) return;
    addToCart({
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      size: firstVariant.size,
      color: firstVariant.color,
      colorName: firstVariant.colorName,
      qty: 1,
      stock: firstVariant.stock || 0,
    });
  };

  const handleBuyNow = (e) => {
    e.preventDefault();
    if (!firstVariant) return;
    addToCart({
      product: product._id,
      name: product.name,
      image: product.images?.[0] || '',
      price: product.price,
      size: firstVariant.size,
      color: firstVariant.color,
      colorName: firstVariant.colorName,
      qty: 1,
      stock: firstVariant.stock || 0,
    }, { showToast: false });
    router.push('/checkout');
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
        <div className="aspect-[4/5] w-full bg-white relative overflow-hidden flex-shrink-0" onClick={handleImageClick}>
          <img
            src={product.images?.[currentImageIndex] || 'https://via.placeholder.com/400x533?text=NO+IMAGE'}
            alt={product.name}
            className="w-full h-full object-cover hover:scale-105 transition-transform duration-700 cursor-pointer"
            loading="lazy"
          />

          {/* Sold Out Overlay */}
          {product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) === 0 && isHovered && (
            <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px] flex items-center justify-center z-10 transition-all duration-300 pointer-events-none">
              <span className="text-black font-black text-sm tracking-wide uppercase">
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
          <h3 className="text-[11px] font-bold text-black uppercase tracking-wide line-clamp-1" style={{ fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif' }}>
            {product.name}
          </h3>

          <div className="relative h-8 mt-2 w-full">
            {/* Default State */}
            <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${isHovered ? 'opacity-0' : 'opacity-100'}`}>
              <span className="text-[10px] font-bold text-black tracking-wide">
                {formatVND(product.price)}
              </span>
            </div>
            
            {/* Hover State */}
            <div className={`absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-300 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
              {product.variants?.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 text-[9px] text-black uppercase tracking-wide mb-1.5">
                  {[...new Set(product.variants.map(v => v.size))]
                    .sort((a, b) => (SIZE_ORDER[a] || 99) - (SIZE_ORDER[b] || 99))
                    .map(size => (
                      <span key={size}>{size}</span>
                  ))}
                </div>
              )}
              <span className="text-[10px] font-bold text-black tracking-wide">
                {formatVND(product.price)}
              </span>
            </div>
          </div>
        </div>
      </Link>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Product Details" size="4xl">
        <div className="flex flex-col gap-6 pb-4">
          {/* Logo */}
          <div className="flex justify-center pt-2">
            <Logo size="lg" />
          </div>

          {/* Images Grid */}
          {product.images?.length > 0 && (
            <div 
              className={`grid gap-2 ${product.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} ${
                product.images.length >= 4 ? 'md:grid-cols-4' :
                product.images.length === 3 ? 'md:grid-cols-3' :
                product.images.length === 2 ? 'md:grid-cols-2' :
                'md:grid-cols-1'
              }`}
            >
              {product.images.map((img, idx) => (
                <div key={idx} className="aspect-[4/5] w-full bg-gray-50 relative overflow-hidden">
                  <img src={img} alt={`${product.name} - ${idx + 1}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
          
          {/* Details */}
          <div className="flex flex-col items-center text-center">
            <h2 className="text-lg md:text-xl font-bold uppercase tracking-wide mb-2 text-black">{product.name}</h2>
            <div className="flex items-center justify-center gap-3 mb-4">
              {product.originalPrice > product.price && (
                <span className="text-lg text-gray-500 line-through font-bold">
                  {formatVND(product.originalPrice)}
                </span>
              )}
              <span className={`text-xl font-bold tracking-wide ${product.originalPrice > product.price ? 'text-red-600' : 'text-black'}`}>
                {formatVND(product.price)}
              </span>
            </div>
            {product.variants?.length > 0 && (
              <div className="mb-6 flex flex-row items-center justify-center gap-3">
                <div className="font-bold text-sm uppercase tracking-wide text-black">Size:</div>
                <div className="flex flex-wrap justify-center gap-2">
                  {[...new Set(product.variants.map(v => v.size))]
                    .sort((a, b) => (SIZE_ORDER[a] || 99) - (SIZE_ORDER[b] || 99))
                    .map(size => (
                      <span key={size} className="px-4 py-1.5 border-2 border-black font-bold text-sm text-black min-w-[36px] text-center rounded-md">{size}</span>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-2 flex flex-col sm:flex-row gap-3 w-full max-w-sm mx-auto">
               <button onClick={handleBuyNow} className="flex-1 bg-black text-white py-3 px-4 text-sm font-bold uppercase tracking-wide hover:bg-gray-800 transition-colors">
                 BUY NOW
               </button>
               <Link href={`/products/${product.slug || product._id}`} className="flex-1 border-2 border-black text-black py-3 px-4 text-sm font-bold uppercase tracking-wide text-center hover:bg-gray-50 transition-colors">
                 VIEW DETAILS
               </Link>
            </div>
          </div>
        </div>
      </Modal>
    </motion.div>
  );
};

export default ProductCard;
