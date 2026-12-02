import { Suspense } from 'react';
import InventoryPage from '@/components/admin/pages/InventoryPage';

export const metadata = {
  title: 'Tồn kho — MAMAÉ Atelier',
};

export default function Page() {
  // Suspense: trang đọc trang / bộ lọc từ URL (useSearchParams)
  return (
    <Suspense fallback={null}>
      <InventoryPage />
    </Suspense>
  );
}
