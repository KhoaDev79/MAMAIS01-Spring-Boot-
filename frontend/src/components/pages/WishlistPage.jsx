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
    <div className="min-h-screen pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-white mb-8">❤️ {t('wishlist.title')}</h1>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : wishlistProducts.length === 0 ? (
          <div className="text-center py-20">
            <span className="text-6xl block mb-4">🤍</span>
            <p className="text-black mb-4">{t('wishlist.empty')}</p>
            <Link href="/shop" className="btn-primary">{t('wishlist.explore')}</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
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
