"use client";
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { getProductByIdAPI } from '@/api/productApi';
import useAuthStore from '@/store/useAuthStore';
import ProductCard from '@/components/ProductCard';
import Spinner from '@/components/ui/Spinner';

const WishlistPage = () => {
  // BE chỉ lưu danh sách productId trong user.wishlist
  const wishlistIds = useAuthStore((s) => s.user?.wishlist);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    document.title = 'Yêu thích — MAMAIS01';
  }, []);

  // Tải lại khi danh sách id thay đổi; visibleProducts lọc ngay để bỏ tim là ẩn liền
  const idsKey = (wishlistIds || []).join(',');
  useEffect(() => {
    let cancelled = false;
    const ids = idsKey ? idsKey.split(',') : [];
    const fetchProducts = async () => {
      // Sản phẩm đã bị xóa sẽ trả 404 -> bỏ qua
      const results = await Promise.allSettled(ids.map((id) => getProductByIdAPI(id)));
      if (cancelled) return;
      setProducts(
        results.filter((r) => r.status === 'fulfilled').map((r) => r.value.data.product)
      );
      setIsLoading(false);
    };
    fetchProducts();
    return () => { cancelled = true; };
  }, [idsKey]);

  const visibleProducts = products.filter((p) => wishlistIds?.includes(p._id));

  return (
    <div className="min-h-screen pt-24 pb-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-xl font-semibold tracking-tight text-[#111] mb-8">SẢN PHẨM YÊU THÍCH</h1>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : visibleProducts.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-[#6B6B6B] text-sm mb-6">Bạn chưa thêm sản phẩm yêu thích nào</p>
            <Link href="/shop" className="btn-primary">Khám phá sản phẩm</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {visibleProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WishlistPage;
