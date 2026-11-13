'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * Hook giúp giải quyết lỗi Hydration Mismatch của Next.js
 * khi render giao diện phụ thuộc vào LocalStorage (Zustand persist).
 * Trả về false khi render trên server và lúc hydrate, true sau khi đã chạy trên trình duyệt.
 * (Dùng useSyncExternalStore thay cho setState trong useEffect để tránh render thừa.)
 */
export const useHasMounted = () =>
  useSyncExternalStore(subscribe, () => true, () => false);
