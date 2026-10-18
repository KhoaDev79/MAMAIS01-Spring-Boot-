"use client";
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import useAuthStore from '@/store/useAuthStore';
import useAuthHydrated from '@/hooks/useAuthHydrated';

const AdminRoute = ({ children }) => {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthHydrated();
  const router = useRouter();
  const pathname = usePathname();

  const isAdmin = !!token && user?.role === 'admin';

  useEffect(() => {
    if (!hydrated) return;
    if (!token) router.replace(`/auth?from=${encodeURIComponent(pathname)}`);
    else if (user?.role !== 'admin') router.replace('/');
  }, [hydrated, token, user, router, pathname]);

  if (!hydrated || !isAdmin) return null;

  return children;
};

export default AdminRoute;
