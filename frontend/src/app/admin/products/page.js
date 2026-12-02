import { Suspense } from 'react';
import ProductsPage from '@/components/admin/pages/ProductsPage';

export const metadata = {
  title: 'MAMAÉ Atelier - Quản lý Sản phẩm',
};

export default function Page() {
  // Suspense: trang đọc trang / bộ lọc từ URL (useSearchParams)
  return (
    <Suspense fallback={null}>
      <ProductsPage />
    </Suspense>
  );
}
