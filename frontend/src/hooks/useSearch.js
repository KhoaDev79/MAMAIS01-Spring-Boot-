"use client";
import { useState, useEffect, useRef } from 'react';
import { getProductsAPI } from '../api/productApi.js';

/**
 * useSearch — debounced search with dropdown results
 * @param {number} delay — debounce delay in ms (default 400)
 */
const useSearch = (delay = 400) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    setIsLoading(true);
    clearTimeout(timerRef.current);

    timerRef.current = setTimeout(async () => {
      try {
        const { data } = await getProductsAPI({ search: query, limit: 6 });
        setResults(data.products);
        setIsOpen(true);
      } catch {
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, delay);

    return () => clearTimeout(timerRef.current);
  }, [query, delay]);

  const clear = () => {
    setQuery('');
    setResults([]);
    setIsOpen(false);
  };

  return { query, setQuery, results, isLoading, isOpen, setIsOpen, clear };
};

export default useSearch;
