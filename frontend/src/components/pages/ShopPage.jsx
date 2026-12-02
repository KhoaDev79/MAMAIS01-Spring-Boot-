"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import useProducts from '@/hooks/useProducts';
import FilterSidebar from '@/components/FilterSidebar';
import SortSidebar from '@/components/SortSidebar';
import SideDrawer from '@/components/ui/SideDrawer';
import { useRouter } from 'next/navigation';
import { usePromotions, promotionHref } from '@/lib/promotions';
import { Sparkles } from 'lucide-react';
import { track } from '@/lib/tracking/tracker';
import { ShopGridSkeleton } from '@/components/ui/Skeleton';
import { SORT_OPTIONS } from '@/utils/constants';
import { useSiteImages } from '@/lib/siteImages';
import { useCollections } from '@/lib/collections';
import CollectionHeader from '@/components/collection/CollectionHeader';
import CollectionEmpty from '@/components/collection/CollectionEmpty';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';
import ShopBlock from '@/components/shop/ShopBlocks';

import { buildBlocks, resolveLayout } from '@/utils/shopLayout';
import { getShopLayoutAPI } from '@/api/shopLayoutApi';
import { useAsyncData } from '@/hooks/useAsyncData';

const ShopPage = () => {
  const { t } = useT();
  const img = useSiteImages(); // ảnh do admin thay ở Product Grid
  const [showFilter, setShowFilter] = useState(false);
  const [showSort, setShowSort] = useState(false);
  const { products, pagination, aiMatchIds, isLoading, error, filters, setFilter: applyFilter, setFilters: applyFilters, setPage: goToPage, clearFilters: resetFilters } = useProducts();

  // Đổi trang / lọc / sắp xếp: đưa khách về đầu danh sách sản phẩm (thanh Lọc · Sắp xếp), KHÔNG về ảnh banner.
  // Chỉ cuộn khi khách đang ở dưới thanh đó (đang xem banner thì để yên).
  const listTopRef = useRef(null);
  const scrollToList = () => {
    const el = listTopRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const setPage = (p) => { goToPage(p); scrollToList(); };
  const setFilter = (k, v) => { applyFilter(k, v); scrollToList(); };
  const setFilters = (updates) => { applyFilters(updates); scrollToList(); };
  const clearFilters = () => { resetFilters(); scrollToList(); };
  const aiSet = new Set(aiMatchIds);
  const searchTerm = filters.search?.trim();
  // Đang xem 1 bộ sưu tập (bấm từ menu COLLECTIONS / trang /collections)
  const collections = useCollections();
  const { promotions } = usePromotions(); // chương trình đang chạy → mục "Chương trình" trong khung Lọc
  const router = useRouter();
  // Chọn 1 chương trình trong khung Lọc → mở trang của chương trình đó (banner, đếm ngược, lọc mức giảm)
  const filterOrOpenPromo = (k, v) => {
    const promo = k === 'promotion' && promotions.find((p) => p.slug === v);
    if (promo) { setShowFilter(false); router.push(promotionHref(promo)); return; }
    setFilter(k, v);
  };
  const currentCollection = filters.collection ? collections.find((c) => c._id === filters.collection) : null;

  // Ghi nhận từ khóa đã tìm (1 lần mỗi từ khóa, sau khi có kết quả) → thống kê + mục "Most searched".
  // Chỉ gửi khi khách đã đồng ý cookie phân tích (tracker tự kiểm tra).
  const trackedSearch = useRef('');
  useEffect(() => {
    if (!searchTerm || isLoading || trackedSearch.current === searchTerm) return;
    trackedSearch.current = searchTerm;
    track('search', { query: searchTerm, results: pagination.total, aiMatches: aiMatchIds.length });
  }, [searchTerm, isLoading, pagination.total, aiMatchIds.length]);

  useEffect(() => {
    document.title = `${t('meta.shop')} — MAMAÉ Atelier`;
  }, [t]);
  const [sortField, sortOrder] = filters.sort
    ? [filters.sort, filters.order]
    : ['position', 'asc'];
  const sortValue = `${sortField}-${sortOrder}`;

  // Bố cục admin tự xếp (Admin → Product Grid): chỉ dùng ở chế độ xem mặc định — khách lọc / tìm / sắp xếp khác thì dùng
  // bố cục tự động để đúng kết quả khách chọn. Lỗi tải / chưa xếp → bố cục tự động.
  const loadLayout = useCallback(() => getShopLayoutAPI().then(({ data }) => data?.layout || null).catch(() => null), []);
  const { data: adminLayout } = useAsyncData(loadLayout);
  const defaultView = sortValue === 'position-asc' && !searchTerm && !filters.collection && !filters.promotion && !filters.category && !filters.gender
    && !filters.availability && !filters.minPrice && !filters.maxPrice && !filters.sizes && !filters.colors;

  // extra: bộ lọc khác đổi cùng lúc (vd. nút "Xóa" của khung sắp xếp bỏ luôn lọc tình trạng hàng)
  const handleSortChange = (val, extra = {}) => {
    const [field, order] = val.split('-');
    setFilters({ sort: field, order, ...extra });
  };

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Đang xem 1 bộ sưu tập → đầu trang của bộ sưu tập; còn lại → banner Shop */}
      {filters.collection ? (
        <CollectionHeader collection={currentCollection} collections={collections} total={pagination.total} loading={isLoading} />
      ) : (
      <div className="w-full relative mb-4">
        <div className="w-full">
          {/* Banner full 1 màn hình (tràn ngang, cao đúng chiều cao màn hình); ảnh khác tỉ lệ thì cắt đều quanh giữa ảnh */}
          <SiteImage
            src={img('shop.banner')}
            alt={t('shopPage.bannerAlt')}
            width={2400} height={1000} sizes="100vw" preload
            className="w-full h-[100svh] min-h-[480px] object-cover object-center block"
          />
        </div>
        <div className="absolute inset-0 bg-black/10 pointer-events-none" />
      </div>
      )}

      <div className="w-full">
        {/* Top Bar (Filter & Sort) */}
        <div ref={listTopRef} className="px-1.5 sm:px-2 lg:px-[11vw] scroll-mt-20">
          <div className="flex items-center justify-between py-4 border-b border-gray-200">
            <div className="text-[10px] font-bold text-black uppercase tracking-normal min-w-0">
              {searchTerm ? (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="truncate">{t('shopPage.resultsFor', { q: searchTerm, n: pagination.total })}</span>
                  {aiMatchIds.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-medium normal-case text-[#6B6B6B]" title={t('shopPage.aiTitle')}>
                      <Sparkles size={12} strokeWidth={1.75} /> {t('shopPage.aiNote')}
                    </span>
                  )}
                </span>
              ) : filters.collection ? (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="truncate">{currentCollection?.title || t('shopPage.collection')} · {t('shopPage.count', { n: pagination.total })}</span>
                  <button type="button" onClick={() => setFilter('collection', '')} className="font-medium normal-case text-[#6B6B6B] underline underline-offset-2 hover:text-black">
                    {t('shopPage.viewAllProducts')}
                  </button>
                </span>
              ) : filters.promotion ? (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="truncate">{promotions.find((p) => p.slug === filters.promotion)?.name || filters.promotion} · {t('shopPage.count', { n: pagination.total || 0 })}</span>
                  <button type="button" onClick={() => setFilter('promotion', '')} className="font-medium normal-case text-[#6B6B6B] underline underline-offset-2 hover:text-black">
                    {t('shopPage.viewAllProducts')}
                  </button>
                </span>
              ) : t('shopPage.count', { n: pagination.total || 0 })}
            </div>

            <div className="flex items-center gap-6">
              <button
                onClick={() => setShowFilter(true)}
                className="text-[10px] font-bold text-black uppercase tracking-normal flex items-center gap-2 hover:opacity-70 transition-colors"
              >
                {t('shopPage.filter')}
              </button>
              <button
                onClick={() => setShowSort(true)}
                className="text-[10px] font-bold text-black uppercase tracking-normal flex items-center gap-2 hover:opacity-70 transition-colors"
              >
                {t('shopPage.sortBy')}
              </button>
            </div>
          </div>
        </div>

        {/* Khung trượt Lọc / Sắp xếp (dùng chung với trang khuyến mãi) */}
        <SideDrawer open={showFilter} onClose={() => setShowFilter(false)}>
          <FilterSidebar filters={filters} setFilter={filterOrOpenPromo} clearFilters={clearFilters} promotions={promotions} onClose={() => setShowFilter(false)} />
        </SideDrawer>
        <SideDrawer open={showSort} onClose={() => setShowSort(false)}>
          <SortSidebar sortValue={sortValue} onSortChange={handleSortChange} filters={filters} setFilter={setFilter} onClose={() => setShowSort(false)} />
        </SideDrawer>

        {/* Main content */}
        <div className="w-full">
          {/* Products grid */}
          {isLoading ? (
            <ShopGridSkeleton />
          ) : error ? (
            <div className="text-center py-32 text-red-500 text-xs font-bold uppercase tracking-normal">{error}</div>
          ) : products.length === 0 ? (
            <CollectionEmpty
              // chỉ đang lọc theo bộ sưu tập (không tìm kiếm / lọc thêm) → "đang cập nhật"
              inCollection={Boolean(filters.collection) && !searchTerm && !filters.category && !filters.gender && !filters.sizes && !filters.availability}
              searchTerm={searchTerm}
              others={collections.filter((c) => c._id !== filters.collection)}
              onClear={clearFilters}
            />
          ) : (
            <div className="flex flex-col gap-y-12 lg:gap-y-[15vw] px-1.5 sm:px-2 lg:px-[11vw] pt-5 lg:pt-[6vw] lg:pb-[6vw]">
              {/* Các khối bố cục (xem utils/shopLayout): cách nhau khoảng trống lớn; trong khối 2 hàng các hàng gần hơn.
                  Máy tính 4 cột; điện thoại 2 cột, ô ảnh lớn / thẻ lớn phủ ngang */}
              {(defaultView && adminLayout ? resolveLayout(adminLayout, products) : buildBlocks(products, !filters.collection && !searchTerm)) /* đang tìm kiếm / xem bộ sưu tập: không chèn dải 4 ảnh */
                .map((block, b) => <ShopBlock key={`${block.type}-${b}`} block={block} img={img} aiSet={aiSet} t={t} first={b === 0} />)}
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex justify-center gap-4 py-12">
              <button
                onClick={() => setPage(pagination.page - 1)}
                disabled={pagination.page === 1}
                className="text-[10px] font-bold uppercase tracking-normal text-black hover:text-black disabled:opacity-20 transition-colors"
              >
                {t('shopPage.prev')}
              </button>

              <div className="flex items-center gap-6">
                {Array.from({ length: pagination.pages }, (_, i) => i + 1)
                  .filter((p) => Math.abs(p - pagination.page) <= 2)
                  .map((p) => (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`text-[10px] font-bold uppercase tracking-normal transition-colors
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
                className="text-[10px] font-bold uppercase tracking-normal text-black hover:text-black disabled:opacity-20 transition-colors"
              >
                {t('shopPage.next')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShopPage;
