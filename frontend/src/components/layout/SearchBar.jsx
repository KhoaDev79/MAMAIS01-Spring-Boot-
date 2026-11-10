"use client";
import { useRef } from 'react';

import { useRouter } from 'next/navigation';;
import { motion, AnimatePresence } from 'framer-motion';
import useSearch from '@/hooks/useSearch';
import useClickOutside from '@/hooks/useClickOutside';
import { formatVND } from '@/utils/formatCurrency';
import Spinner from '../ui/Spinner.jsx';
import { track } from '@/lib/tracking/tracker';

const SearchBar = () => {
  const { query, setQuery, results, isLoading, isOpen, setIsOpen, clear } = useSearch();
  const containerRef = useRef(null);
  const router = useRouter();

  useClickOutside(containerRef, () => setIsOpen(false));

  const handleSelect = (slug) => {
    clear();
    router.push(`/products/${slug}`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (query.trim()) {
      track('search', { query: query.trim().slice(0, 60) });
      router.push(`/shop?search=${encodeURIComponent(query.trim())}`);
      clear();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <form onSubmit={handleSubmit}>
        <div className="flex items-center gap-2 px-3 py-2 glass rounded-xl w-48 sm:w-64 focus-within:border-primary-500 transition-all">
          <span className="text-black text-sm">🔍</span>
          <input
            id="search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => query && setIsOpen(true)}
            placeholder="Tìm kiếm..."
            className="bg-transparent text-sm text-gray-200 placeholder-gray-500 focus:outline-none flex-1 min-w-0"
          />
          {isLoading && <Spinner size="sm" />}
          {query && !isLoading && (
            <button type="button" onClick={clear} className="text-black hover:text-gray-300">✕</button>
          )}
        </div>
      </form>

      {/* Dropdown results */}
      <AnimatePresence>
        {isOpen && results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="absolute top-full left-0 right-0 mt-2 glass-dark rounded-xl overflow-hidden shadow-xl z-50"
          >
            {results.map((product) => (
              <button
                key={product._id}
                onClick={() => handleSelect(product.slug)}
                className="flex items-center gap-3 w-full px-3 py-2.5 hover:bg-dark-700 transition-colors text-left"
              >
                <img
                  src={product.images?.[0]}
                  alt={product.name}
                  className="w-10 h-10 rounded-lg object-cover"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-200 truncate">{product.name}</p>
                  <p className="text-xs text-primary-400">{formatVND(product.price)}</p>
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SearchBar;
