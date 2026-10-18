"use client";
import { useSyncExternalStore } from 'react';
import useAuthStore from '@/store/useAuthStore';

// auth-store được persist trong localStorage -> chờ hydrate xong mới đọc token/role.
// Server snapshot luôn là false để tránh hydration mismatch.
const useAuthHydrated = () =>
  useSyncExternalStore(
    (cb) => useAuthStore.persist.onFinishHydration(cb),
    () => useAuthStore.persist.hasHydrated(),
    () => false
  );

export default useAuthHydrated;
