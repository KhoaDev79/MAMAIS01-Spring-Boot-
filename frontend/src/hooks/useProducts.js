"use client";
import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { getProductsAPI } from '../api/productApi.js';

/**
 * useProducts — manages product list with server-side filter/search/pagination
 * Used by ShopPage
 */
const useProducts = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Read filters from URL params (makes filters shareable/bookmarkable)
  const filters = {
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    gender: searchParams.get('gender') || '',
    condition: searchParams.get('condition') || '',
    availability: searchParams.get('availability') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    sizes: searchParams.get('sizes') || '',
    colors: searchParams.get('colors') || '',
    sort: searchParams.get('sort') || 'position',
    order: searchParams.get('order') || 'asc',
    page: parseInt(searchParams.get('page')) || 1,
  };

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== null && !Number.isNaN(v))
      );
      const { data } = await getProductsAPI(params);
      setProducts(data.products);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải sản phẩm');
    } finally {
      setIsLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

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

  return { products, pagination, isLoading, error, filters, setFilter, setPage, clearFilters };
};

export default useProducts;
