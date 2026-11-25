"use client";
import { useState, useEffect } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useT } from '@/i18n/LanguageProvider';
import { getMeAPI } from '@/api/authApi';
import { getProductByIdAPI } from '@/api/productApi';
import useAuthStore from '@/store/useAuthStore';
import ProductCard from '@/components/ProductCard';
import Spinner from '@/components/ui/Spinner';

/**
 * Trang Yêu thích. API chỉ lưu mã sản phẩm → lấy thông tin từng sản phẩm (giá, ảnh, tồn kho hiện tại),
 * bỏ qua sản phẩm đã gỡ / ngừng bán. Mỗi thẻ có nút Xóa khỏi danh sách.
 */
const WishlistPage = () => {
  const [wishlistProducts, setWishlistProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removing, setRemoving] = useState(null);
  const toggleWishlist = useAuthStore((s) => s.toggleWishlist);
  const { t } = useT();

  useEffect(() => { document.title = `${t('meta.wishlist')} — MAMAÉ Atelier`; }, [t]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await getMeAPI();
        const ids = (data.user?.wishlist || []).map(String);
        const products = await Promise.all(ids.map((id) => getProductByIdAPI(id)
          .then(({ data: d }) => d.product)
          .catch(() => null)));
        if (alive) setWishlistProducts(products.filter((p) => p && p.isActive !== false));
      } catch {
        if (alive) setWishlistProducts([]);
      } finally {
        if (alive) setIsLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const remove = async (id) => {
    setRemoving(id);
    const ok = await toggleWishlist(id);
    setRemoving(null);
    if (ok) {
      setWishlistProducts((list) => list.filter((p) => p._id !== id));
      toast.success(t('product.wishRemoved'));
    } else {
      toast.error(t('product.wishFail'));
    }
  };

  return (
    <div className="min-h-screen bg-white pt-24 sm:pt-28 pb-20">
      <div className="px-2 sm:px-4 lg:px-5">
        <h1 className="px-2 sm:px-0 mb-6 sm:mb-8 text-[12px] sm:text-[14px] uppercase tracking-[0.04em] text-[#111]">
          {t('wishlist.title')}
          {!isLoading && wishlistProducts.length > 0 && <span className="ml-2 text-[#8A8A8A] tabular-nums">({wishlistProducts.length})</span>}
        </h1>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : wishlistProducts.length === 0 ? (
          <div className="px-2 sm:px-0 py-24 flex flex-col items-center text-center">
            <p className="text-[12px] sm:text-[13px] text-[#5A5A5A]">{t('wishlist.empty')}</p>
            <Link href="/shop" className="mt-8 inline-flex items-center h-11 px-8 bg-[#111] text-white text-[12px] uppercase tracking-[0.04em] hover:bg-[#333] transition-colors">
              {t('wishlist.explore')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-2 sm:gap-x-4 lg:gap-x-5 gap-y-6 lg:gap-y-10">
            {wishlistProducts.map((product) => (
              <div key={product._id} className="flex flex-col">
                <ProductCard product={product} />
                <button type="button" onClick={() => remove(product._id)} disabled={removing === product._id}
                  className="mt-2 self-start text-[11px] uppercase tracking-[0.04em] text-[#6B6B6B] underline underline-offset-4 hover:text-[#111] disabled:opacity-50 transition-colors">
                  {t('wishlist.remove')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WishlistPage;
