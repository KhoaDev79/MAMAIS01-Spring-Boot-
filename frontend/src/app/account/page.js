"use client";
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/** `/account`: máy tính mở thẳng Lịch sử đơn hàng; điện thoại hiện thẻ thành viên + menu (do AccountShell vẽ). */
export default function AccountHome() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const router = useRouter();
  useEffect(() => {
    if (isDesktop) router.replace('/account/orders');
  }, [isDesktop, router]);
  return null;
}
