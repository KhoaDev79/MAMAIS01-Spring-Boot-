"use client";
import { useEffect } from 'react';
import useAuthStore from '@/store/useAuthStore';
import useAuthHydrated from '@/hooks/useAuthHydrated';

// Khi mở app: xác thực lại token và làm mới user (role, trạng thái khóa, wishlist)
// thay vì tin hoàn toàn vào dữ liệu cũ trong localStorage.
const AuthSync = () => {
  const hydrated = useAuthHydrated();

  useEffect(() => {
    if (hydrated && useAuthStore.getState().token) {
      useAuthStore.getState().fetchMe();
    }
  }, [hydrated]);

  return null;
};

export default AuthSync;
