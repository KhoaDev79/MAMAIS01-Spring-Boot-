"use client";
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import useAuthStore from '@/store/useAuthStore';
import useAuthHydrated from '@/hooks/useAuthHydrated';

// Chặn các trang yêu cầu đăng nhập (đơn hàng, hồ sơ, yêu thích...)
const PrivateRoute = ({ children }) => {
  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthHydrated();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (hydrated && !token) router.replace(`/auth?from=${encodeURIComponent(pathname)}`);
  }, [hydrated, token, router, pathname]);

  if (!hydrated || !token) return null;

  return children;
};

export default PrivateRoute;
