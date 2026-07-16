"use client";
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import useProducts from '@/hooks/useProducts';
import FilterSidebar from '@/components/FilterSidebar';
import SortSidebar from '@/components/SortSidebar';
import ProductCard from '@/components/ProductCard';
import Spinner from '@/components/ui/Spinner';
import { SORT_OPTIONS } from '@/utils/constants';

const ShopPage = () => {
  const [showFilter, setShowFilter] = useState(false);
  const [showSort, setShowSort] = useState(false);
  const { products, pagination, isLoading, error, filters, setFilter, setPage, clearFilters } = useProducts();

  useEffect(() => {
    document.title = 'MAMAIS01';
  }, []);
  const [sortField, sortOrder] = filters.sort
    ? [filters.sort, filters.order]
    : ['position', 'asc'];
  const sortValue = `${sortField}-${sortOrder}`;

  const handleSortChange = (val) => {
    const [field, order] = val.split('-');
    setFilter('sort', field);
    setFilter('order', order);
  };

  return (
    <div className="min-h-screen bg-white text-black pt-[49px] sm:pt-[60px]">
      {/* Top Banner Image */}
      <div className="w-full h-[60vh] relative mb-4">
        <img
          src="https://res.cloudinary.com/bziesgty/image/upload/v1784216323/660728981_18316083463273739_2767582169846288979_n_cqn70z.jpg"
          alt="Shop Banner"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-black/20 pointer-events-none" />
      </div>

      <div className="w-full">
        {/* Top Bar (Filter & Sort) */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-200">
          <div className="text-[10px] font-bold text-black uppercase tracking-wide">
            {pagination.total > 0 ? `${pagination.total} Products` : '0 Products'}
          </div>

          <div className="flex items-center gap-6">
            <button
              onClick={() => setShowFilter(true)}
              className="text-[10px] font-bold text-black uppercase tracking-wide flex items-center gap-2 hover:opacity-70 transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="21" x2="4" y2="14"></line>
                <line x1="4" y1="10" x2="4" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12" y2="3"></line>
                <line x1="20" y1="21" x2="20" y2="16"></line>
                <line x1="20" y1="12" x2="20" y2="3"></line>
                <line x1="1" y1="14" x2="7" y2="14"></line>
                <line x1="9" y1="8" x2="15" y2="8"></line>
                <line x1="17" y1="16" x2="23" y2="16"></line>
              </svg>
              FILTER
            </button>
            <button
              onClick={() => setShowSort(true)}
              className="text-[10px] font-bold text-black uppercase tracking-wide flex items-center gap-2 hover:opacity-70 transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <polyline points="19 12 12 19 5 12"></polyline>
              </svg>
              SORT BY
            </button>
          </div>
        </div>

        {/* Filter Drawer */}
        <AnimatePresence>
          {showFilter && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowFilter(false)}
                className="fixed inset-0 bg-black/30 z-[60]"
              />
              {/* Drawer */}
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'tween', duration: 0.3 }}
                className="fixed top-0 right-0 h-full w-[400px] max-w-full bg-white z-[70] flex flex-col shadow-2xl"
              >
                 <FilterSidebar filters={filters} setFilter={setFilter} clearFilters={clearFilters} onClose={() => setShowFilter(false)} />
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Sort Drawer */}
        <AnimatePresence>
          {showSort && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowSort(false)}
                className="fixed inset-0 bg-black/30 z-[60]"
              />
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'tween', duration: 0.3 }}
                className="fixed top-0 right-0 h-full w-[400px] max-w-full bg-white z-[70] flex flex-col shadow-2xl"
              >
                 <SortSidebar sortValue={sortValue} onSortChange={handleSortChange} filters={filters} setFilter={setFilter} onClose={() => setShowSort(false)} />
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Main content */}
        <div className="w-full">
          {/* Products grid */}
          {isLoading ? (
            <div className="flex justify-center py-32">
              <Spinner size="lg" />
            </div>
          ) : error ? (
            <div className="text-center py-32 text-red-500 text-xs font-bold uppercase tracking-wide">{error}</div>
          ) : products.length === 0 ? (
            <div className="text-center py-32 border-b border-gray-200">
              <p className="text-black text-sm uppercase tracking-wide font-bold mb-6">NO RESULTS FOUND</p>
              <button onClick={clearFilters} className="btn-outline text-xs">
                CLEAR FILTERS
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-0">
              {products.map((product) => (
                <div key={product._id} className="bg-white border-r border-b border-gray-100 last:border-r-0">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex justify-center gap-4 py-12">
              <button
                onClick={() => setPage(pagination.page - 1)}
                disabled={pagination.page === 1}
                className="text-[10px] font-bold uppercase tracking-wide text-black hover:text-black disabled:opacity-20 transition-colors"
              >
                PREV
              </button>

              <div className="flex items-center gap-6">
                {Array.from({ length: pagination.pages }, (_, i) => i + 1)
                  .filter((p) => Math.abs(p - pagination.page) <= 2)
                  .map((p) => (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`text-[10px] font-bold uppercase tracking-wide transition-colors
                        ${p === pagination.page
                          ? 'text-black border-b border-black'
                          : 'text-black hover:text-black'}`}
                    >
                      {p}
                    </button>
                  ))}
              </div>

              <button
                onClick={() => setPage(pagination.page + 1)}
                disabled={pagination.page === pagination.pages}
                className="text-[10px] font-bold uppercase tracking-wide text-black hover:text-black disabled:opacity-20 transition-colors"
              >
                NEXT
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShopPage;
