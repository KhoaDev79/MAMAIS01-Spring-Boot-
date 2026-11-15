'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Theo dõi 1 media query (vd `(min-width: 1024px)`). Trên server / lúc hydrate trả `serverValue`
 * để không lệch HTML; sau đó cập nhật theo trình duyệt và khi đổi cỡ màn hình.
 */
export function useMediaQuery(query, serverValue = false) {
  const subscribe = useCallback((onChange) => {
    const mql = window.matchMedia(query);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => serverValue);
}
