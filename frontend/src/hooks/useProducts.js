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
const useProducts = () => {
  const { t } = useT();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  

  // Read filters from URL params (makes filters shareable/bookmarkable)
  const filters = {
    search: searchParams.get('search') || '',
    collection: searchParams.get('collection') || '', // id bộ sưu tập (chỉ hiện sản phẩm của bộ sưu tập đó)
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
  };

  const loadProducts = useCallback(async () => {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== '' && v !== null && !Number.isNaN(v))
    );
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

  const updateSearchParams = (params) => {
    router.push(`${pathname}?${params.toString()}`);
  };

  // Update a single filter and reset to page 1
  const setFilter = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set('page', '1');
    updateSearchParams(params);
  };

  const setPage = (page) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', page.toString());
    updateSearchParams(params);
  };

  const clearFilters = () => {
    router.push(pathname);
  };

  return { products, pagination, aiMatchIds, isLoading, error, filters, setFilter, setPage, clearFilters };
};

export default useProducts;
