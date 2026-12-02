import { Suspense } from 'react';
import CustomersPage from '@/components/admin/pages/CustomersPage';

export const metadata = {
  title: 'MAMAÉ Atelier - Quản lý Khách hàng',
};

export default function Page() {
  // Suspense: trang đọc trang / bộ lọc từ URL (useSearchParams)
  return (
    <Suspense fallback={null}>
      <CustomersPage />
    </Suspense>
  );
}
