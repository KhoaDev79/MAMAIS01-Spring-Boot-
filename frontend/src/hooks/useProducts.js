"use client";
import { useCallback } from 'react';
import { useT } from '@/i18n/LanguageProvider';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { getProductsAPI } from '../api/productApi.js';
import { useAsyncData } from './useAsyncData';

/**
 * useProducts — manages product list with server-side filter/search/pagination
 * Used by ShopPage
 */
/** Số sản phẩm mỗi trang Shop: lấy hết trong 1 lần (API cho tối đa 100). */
const ALL_IN_ONE_PAGE = 100;

/** Bộ lọc đọc từ URL (chia sẻ / lưu link được): searchParams → object bộ lọc. */
const readFilters = (searchParams) => ({
  search: searchParams.get('search') || '',
  collection: searchParams.get('collection') || '', // id bộ sưu tập (chỉ hiện sản phẩm của bộ sưu tập đó)
  promotion: searchParams.get('promotion') || '', // slug chương trình khuyến mãi đang chạy (chỉ sản phẩm thuộc chương trình)
  category: searchParams.get('category') || '',
  gender: searchParams.get('gender') || '',
  availability: searchParams.get('availability') || '',
  minPrice: searchParams.get('minPrice') || '',
  maxPrice: searchParams.get('maxPrice') || '',
  sizes: searchParams.get('sizes') || '',
  colors: searchParams.get('colors') || '',
  sort: searchParams.get('sort') || 'position',
  order: searchParams.get('order') || 'asc',
  page: parseInt(searchParams.get('page')) || 1,
});

const useProducts = () => {
  const { t } = useT();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  

  // Read filters from URL params (makes filters shareable/bookmarkable)
  const filters = readFilters(searchParams);

  const loadProducts = useCallback(async () => {
    const params = Object.fromEntries(
      Object.entries(readFilters(searchParams)).filter(([, v]) => v !== '' && v !== null && !Number.isNaN(v))
    );
    // Hiện tất cả sản phẩm trong 1 trang (tối đa 100 — giới hạn của API; vượt quá thì thanh phân trang tự hiện)
    params.limit = ALL_IN_ONE_PAGE;
    const { data } = await getProductsAPI(params);
    return data;
  }, [searchParams]);

  // Tải lại khi bộ lọc trên URL đổi; kết quả của lần lọc cũ (về chậm) bị bỏ qua
  const { data, isLoading, error: loadError } = useAsyncData(loadProducts);
  const products = data?.products ?? [];
  const pagination = data?.pagination ?? { page: 1, pages: 1, total: 0 };
  // Tìm kiếm thông minh: id sản phẩm tìm được nhờ AI (tên / mô tả không chứa từ khóa)
  const aiMatchIds = data?.aiMatchIds ?? [];
  const error = loadError && !isLoading
    ? (loadError.response?.data?.message || t('shopPage.loadFail'))
    : null;

  // scroll: false — Next mặc định cuộn lên đầu trang (ảnh banner) mỗi lần đổi URL;
  // ShopPage tự cuộn tới lưới sản phẩm thay vào đó
  const updateSearchParams = (params) => {
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // Đổi nhiều bộ lọc trong 1 lần đẩy URL (gọi setFilter 2 lần liền nhau thì lần sau ghi đè lần trước,
  // vì cả hai cùng dựng từ searchParams cũ) → về trang 1
  const setFilters = (updates) => {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.set('page', '1');
    updateSearchParams(params);
  };

  // Update a single filter and reset to page 1
  const setFilter = (key, value) => setFilters({ [key]: value });

  const setPage = (page) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', page.toString());
    updateSearchParams(params);
  };

  const clearFilters = () => {
    router.push(pathname, { scroll: false });
  };

  return { products, pagination, aiMatchIds, isLoading, error, filters, setFilter, setFilters, setPage, clearFilters };
};

export default useProducts;
