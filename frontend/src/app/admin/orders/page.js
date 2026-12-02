import { Suspense } from 'react';
import AdminOrdersPage from '@/components/admin/pages/OrdersPage';

export const metadata = {
  title: 'MAMAÉ Atelier - Quản lý Đơn hàng',
};

export default function Page() {
  // Suspense: trang đọc trang / bộ lọc từ URL (useSearchParams)
  return (
    <Suspense fallback={null}>
      <AdminOrdersPage />
    </Suspense>
  );
}
