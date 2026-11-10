'use client';

import { useState, useEffect } from 'react';

/**
 * Hook giúp giải quyết lỗi Hydration Mismatch của Next.js
 * khi render giao diện phụ thuộc vào LocalStorage (Zustand persist).
 */
export const useHasMounted = () => {
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  return hasMounted;
};
