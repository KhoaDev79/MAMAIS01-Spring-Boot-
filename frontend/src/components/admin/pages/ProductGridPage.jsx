"use client";
import { useState, useEffect, useCallback } from 'react';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { getProductsAPI } from '@/api/productApi';
import { formatVND } from '@/utils/formatCurrency';
import { CATEGORIES } from '@/utils/constants';

const ProductGridPage = () => {
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [sizeDisplayMode, setSizeDisplayMode] = useState('max'); // 'all', 'instock', 'max', 'hidden'
  const [selectedSizeFilter, setSelectedSizeFilter] = useState([]); // array of sizes
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState([]); // array of categories
  const [selectedConditionFilter, setSelectedConditionFilter] = useState(''); // '', 'pick', 'ready'

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      // Fetch products using admin flag to see all products including hidden ones
      // Use limit: 30 for a larger grid, and only fetch in-stock products
      const params = { page, limit: 30, admin: 'true', availability: 'in-stock' };
      if (selectedSizeFilter.length > 0) {
        params.sizes = selectedSizeFilter.join(',');
      }
      if (selectedCategoryFilter.length > 0) {
        params.category = selectedCategoryFilter.join(',');
      }
      if (selectedConditionFilter === 'pick') {
        params.condition = 'Hàng pick store (new)';
      } else if (selectedConditionFilter === 'ready') {
        // Hàng có sẵn = tất cả trừ hàng pick store
        params.condition = 'New 100% (còn nguyên tag),like new 99% (mặc lướt, như mới),độ mới>90% (đồ dùng ít, còn rất tốt)';
      }
      const { data } = await getProductsAPI(params);
      setProducts(data.products);
      setPagination(data.pagination);
    } catch {
      // errors silently handled in overview
    } finally {
      setIsLoading(false);
    }
  }, [page, selectedSizeFilter, selectedCategoryFilter, selectedConditionFilter]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Tổng hợp sản phẩm" />
      <div className="p-8 max-w-[1600px] mx-auto">
        {/* Summary and Filters */}
        <div className="flex flex-col md:flex-row md:items-start justify-between mb-8 gap-6">
          <p className="text-xs font-semibold text-[#111] uppercase tracking-normal mt-2">
            Tổng cộng: {pagination.total} sản phẩm
          </p>

          <div className="flex flex-col gap-3">
            {/* Filter by Condition */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] text-[#6B6B6B] uppercase font-bold mr-2 w-16">Loại hàng:</span>
              <button 
                onClick={() => { setSelectedConditionFilter(prev => prev === 'ready' ? '' : 'ready'); setPage(1); }}
                className={`px-3 py-1.5 text-[10px] uppercase font-bold transition-colors ${selectedConditionFilter === 'ready' ? 'bg-black text-white' : 'bg-[#F5F5F5] text-[#6B6B6B] hover:bg-[#E5E5E5]'}`}
              >
                Hàng có sẵn
              </button>
              <button 
                onClick={() => { setSelectedConditionFilter(prev => prev === 'pick' ? '' : 'pick'); setPage(1); }}
                className={`px-3 py-1.5 text-[10px] uppercase font-bold transition-colors ${selectedConditionFilter === 'pick' ? 'bg-black text-white' : 'bg-[#F5F5F5] text-[#6B6B6B] hover:bg-[#E5E5E5]'}`}
              >
                Hàng Pick Store
              </button>
              {selectedConditionFilter && (
                <button 
                  onClick={() => { setSelectedConditionFilter(''); setPage(1); }}
                  className="px-2 py-1.5 text-[10px] uppercase font-bold text-red-500 hover:text-red-700 transition-colors ml-2 flex items-center gap-1"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                  Bỏ lọc
                </button>
              )}
            </div>

            {/* Filter by Category */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] text-[#6B6B6B] uppercase font-bold mr-2 w-16">Lọc DM:</span>
              {CATEGORIES.map(cat => (
                <button 
                  key={cat.value}
                  onClick={() => { 
                    setSelectedCategoryFilter(prev => prev.includes(cat.value) ? prev.filter(c => c !== cat.value) : [...prev, cat.value]); 
                    setPage(1); 
                  }}
                  className={`px-3 py-1.5 text-[10px] uppercase font-bold transition-colors ${selectedCategoryFilter.includes(cat.value) ? 'bg-black text-white' : 'bg-[#F5F5F5] text-[#6B6B6B] hover:bg-[#E5E5E5]'}`}
                >
                  {cat.label}
                </button>
              ))}
              {selectedCategoryFilter.length > 0 && (
                <button 
                  onClick={() => { setSelectedCategoryFilter([]); setPage(1); }}
                  className="px-2 py-1.5 text-[10px] uppercase font-bold text-red-500 hover:text-red-700 transition-colors ml-2 flex items-center gap-1"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                  Bỏ lọc
                </button>
              )}
            </div>

            {/* Filter by Size */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] text-[#6B6B6B] uppercase font-bold mr-2 w-16">Lọc Size:</span>
              {['S', 'M', 'L', 'XL'].map(size => (
                <button 
                  key={size}
                  onClick={() => { 
                    setSelectedSizeFilter(prev => prev.includes(size) ? prev.filter(s => s !== size) : [...prev, size]); 
                    setPage(1); 
                  }}
                  className={`px-3 py-1.5 text-[10px] uppercase font-bold transition-colors ${selectedSizeFilter.includes(size) ? 'bg-black text-white' : 'bg-[#F5F5F5] text-[#6B6B6B] hover:bg-[#E5E5E5]'}`}
                >
                  {size}
                </button>
              ))}
              {selectedSizeFilter.length > 0 && (
                <button 
                  onClick={() => { setSelectedSizeFilter([]); setPage(1); }}
                  className="px-2 py-1.5 text-[10px] uppercase font-bold text-red-500 hover:text-red-700 transition-colors ml-2 flex items-center gap-1"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                  Bỏ lọc
                </button>
              )}
            </div>

            {/* Display Mode */}
            <div className="flex flex-wrap items-center gap-2 mt-1 sm:mt-0">
              <span className="text-[10px] text-[#6B6B6B] uppercase font-bold mr-2 w-16">Hiển thị:</span>
              <button 
                onClick={() => setSizeDisplayMode(prev => prev === 'instock' ? 'all' : 'instock')}
                className={`px-3 py-1.5 text-[10px] uppercase font-bold transition-colors ${sizeDisplayMode === 'instock' ? 'bg-black text-white' : 'bg-[#F5F5F5] text-[#6B6B6B] hover:bg-[#E5E5E5]'}`}
              >
                Còn hàng
              </button>
              <button 
                onClick={() => setSizeDisplayMode(prev => prev === 'max' ? 'all' : 'max')}
                className={`px-3 py-1.5 text-[10px] uppercase font-bold transition-colors ${sizeDisplayMode === 'max' ? 'bg-black text-white' : 'bg-[#F5F5F5] text-[#6B6B6B] hover:bg-[#E5E5E5]'}`}
              >
                Nhiều nhất
              </button>
              <button 
                onClick={() => setSizeDisplayMode(prev => prev === 'hidden' ? 'all' : 'hidden')}
                className={`px-3 py-1.5 text-[10px] uppercase font-bold transition-colors ${sizeDisplayMode === 'hidden' ? 'bg-black text-white' : 'bg-[#F5F5F5] text-[#6B6B6B] hover:bg-[#E5E5E5]'}`}
              >
                Ẩn
              </button>
              {sizeDisplayMode !== 'all' && (
                <button 
                  onClick={() => setSizeDisplayMode('all')}
                  className="px-2 py-1.5 text-[10px] uppercase font-bold text-red-500 hover:text-red-700 transition-colors ml-2 flex items-center gap-1"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                  Bỏ lọc
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-8">
            {products.map((product) => (
              <div key={product._id} className="flex flex-col group relative">
                {/* Image */}
                <div className="relative aspect-[3/4] bg-[#F5F5F5] mb-3 overflow-hidden">
                  <img
                    src={product.images?.[0] || 'https://via.placeholder.com/300'}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {/* Status Badges */}
                  <div className="absolute top-2 left-2 flex flex-col gap-1">
                    {!product.isActive && (
                      <span className="bg-red-500 text-white text-[9px] px-1.5 py-0.5 uppercase tracking-normal font-bold">
                        Đã ẩn
                      </span>
                    )}
                    {product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) === 0 && (
                      <span className="bg-black text-white text-[9px] px-1.5 py-0.5 uppercase tracking-normal font-bold">
                        Hết hàng
                      </span>
                    )}
                  </div>
                </div>

                {/* Info */}
                <div className="flex flex-col flex-1">
                  <h3 className="text-[11px] font-bold text-[#111] line-clamp-2 leading-tight uppercase tracking-normal mb-2">
                    {product.name}
                  </h3>
                  
                  <div className="flex flex-col gap-1.5 mt-auto">
                    {/* Sizes */}
                    {sizeDisplayMode !== 'hidden' && (
                      <div className="flex flex-wrap gap-1">
                        {(() => {
                          if (!product.variants || product.variants.length === 0) return <span className="text-[10px] text-[#6B6B6B]">—</span>;
                          
                          let sizesToRender = [];

                          if (selectedSizeFilter.length > 0) {
                            sizesToRender = selectedSizeFilter;
                          } else if (sizeDisplayMode === 'all') {
                            sizesToRender = [...new Set(product.variants.map(v => v.size))];
                          } else if (sizeDisplayMode === 'instock') {
                            const inStockVariants = product.variants.filter(v => (v.stock || 0) > 0);
                            sizesToRender = [...new Set(inStockVariants.map(v => v.size))];
                            if (sizesToRender.length === 0) return <span className="text-[9px] text-red-500 font-bold uppercase tracking-normal">Hết hàng</span>;
                          } else if (sizeDisplayMode === 'max') {
                            const sizeMap = product.variants.reduce((acc, v) => {
                              acc[v.size] = (acc[v.size] || 0) + (v.stock || 0);
                              return acc;
                            }, {});
                            let maxStock = 0;
                            for (const count of Object.values(sizeMap)) {
                              if (count > maxStock) maxStock = count;
                            }
                            if (maxStock === 0) return <span className="text-[9px] text-red-500 font-bold uppercase tracking-normal">Hết hàng</span>;
                            sizesToRender = Object.entries(sizeMap)
                              .filter(([_, count]) => count === maxStock)
                              .map(([size, _]) => size);
                          }

                          return sizesToRender.map((size) => (
                            <span key={size} className="text-[11px] px-1.5 py-0.5 bg-[#EEEEEE] text-black uppercase font-bold border border-[#CCCCCC] rounded-md">
                              {size}
                            </span>
                          ));
                        })()}
                      </div>
                    )}

                    {/* Price */}
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] font-bold text-[#111]">{formatVND(product.price)}</span>
                      {product.originalPrice > product.price && (
                        <span className="text-[10px] text-[#6B6B6B] line-through">
                          {formatVND(product.originalPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex justify-center items-center gap-4 mt-12 pt-6 border-t border-[#E5E5E5]">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-[#111] disabled:opacity-30 transition-colors"
            >
              ← Trước
            </button>
            <span className="text-xs font-medium text-[#111]">{page} / {pagination.pages}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page === pagination.pages}
              className="text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-[#111] disabled:opacity-30 transition-colors"
            >
              Sau →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductGridPage;
