"use client";
import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import useAuthStore from '@/store/useAuthStore';
import { useHasMounted } from '@/hooks/useHasMounted';

/**
 * Bọc các trang cần đăng nhập (Tài khoản, Đơn hàng, Yêu thích...).
 * - Chưa đăng nhập mà mở trang → chuyển tới /auth?from=<trang hiện tại>, đăng nhập xong quay lại đúng trang.
 * - Đăng xuất ngay trên trang → gỡ nội dung trang ra (không vẽ form với tài khoản rỗng), việc chuyển trang
 *   để nút Đăng xuất tự quyết (về trang chủ như hiện tại), tránh 2 lệnh chuyển trang tranh nhau.
 * - Chỉ vẽ sau khi đã nạp tài khoản từ localStorage (tránh nháy "chưa đăng nhập" lúc tải trang).
 */
export default function RequireAuth({ children }) {
  const hasMounted = useHasMounted();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();
  const wasSignedIn = useRef(false);

  useEffect(() => {
    if (!hasMounted) return;
    if (token) {
      wasSignedIn.current = true;
    } else if (!wasSignedIn.current) {
      router.replace(`/auth?from=${encodeURIComponent(pathname)}`);
    }
  }, [hasMounted, token, pathname, router]);

  if (!hasMounted || !token || !user) return null;
  return children;
}
