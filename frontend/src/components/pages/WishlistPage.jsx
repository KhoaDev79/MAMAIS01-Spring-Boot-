"use client";
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useT } from '@/i18n/LanguageProvider';
import { getMeAPI } from '@/api/authApi';
import useAuthStore from '@/store/useAuthStore';
import ProductCard from '@/components/ProductCard';
import Spinner from '@/components/ui/Spinner';

const WishlistPage = () => {
  const [wishlistProducts, setWishlistProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const { t } = useT();

  useEffect(() => {
    document.title = `${t('meta.wishlist')} — MAMAIS01`;
    const fetchWishlist = async () => {
      try {
        const { data } = await getMeAPI();
        setWishlistProducts(data.user?.wishlist || []);
      } catch {
        setWishlistProducts([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchWishlist();
  }, [t]);

  return (
    <div className="min-h-screen bg-white pt-24 sm:pt-28 pb-20">
      <div className="px-2 sm:px-4 lg:px-5">
        <h1 className="px-2 sm:px-0 mb-6 sm:mb-8 text-[13px] sm:text-[14px] uppercase tracking-[0.04em] text-[#111]">
          {t('wishlist.title')}
          {!isLoading && wishlistProducts.length > 0 && <span className="ml-2 text-[#8A8A8A] tabular-nums">({wishlistProducts.length})</span>}
        </h1>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : wishlistProducts.length === 0 ? (
          <div className="px-2 sm:px-0 py-24 flex flex-col items-center text-center">
            <p className="text-[13px] text-[#5A5A5A]">{t('wishlist.empty')}</p>
            <Link href="/shop" className="mt-8 inline-flex items-center h-11 px-8 bg-[#111] text-white text-[12px] uppercase tracking-[0.04em] hover:bg-[#333] transition-colors">
              {t('wishlist.explore')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-2 sm:gap-x-4 lg:gap-x-5 gap-y-6 lg:gap-y-10">
            {wishlistProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WishlistPage;
