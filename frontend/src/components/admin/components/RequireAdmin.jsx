"use client";
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import useAuthStore from '@/store/useAuthStore';
import { useHasMounted } from '@/hooks/useHasMounted';

/**
 * Chỉ admin mới vào trang quản trị. Chưa đăng nhập → trang đăng nhập (xong quay lại /admin);
 * tài khoản khách → trang chủ; vừa đăng xuất → nút Đăng xuất tự đưa về trang chủ.
 * (API quản trị vẫn được backend chặn 403 — đây chỉ là lớp giao diện.)
 */
export default function RequireAdmin({ children }) {
  const mounted = useHasMounted();
  const token = useAuthStore((s) => s.token);
  const role = useAuthStore((s) => s.user?.role);
  const router = useRouter();
  const wasAdmin = useRef(false);

  useEffect(() => {
    if (!mounted) return;
    if (token && role === 'admin') wasAdmin.current = true;
    else if (wasAdmin.current) return; // vừa bấm Đăng xuất: để nút đó đưa về trang chủ, không tranh chuyển trang
    else if (!token) router.replace('/auth?from=/admin');
    else router.replace('/');
  }, [mounted, token, role, router]);

  if (!mounted || !token || role !== 'admin') return null;
  return children;
}
