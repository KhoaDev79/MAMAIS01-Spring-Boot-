import { Suspense } from 'react';
import PromotionsPage from '@/components/admin/pages/PromotionsPage';

export const metadata = {
  title: 'MAMAÉ Atelier - Chương trình khuyến mãi',
};

export default function Page() {
  // Suspense: trang đọc trang / bộ lọc từ URL (useSearchParams)
  return (
    <Suspense fallback={null}>
      <PromotionsPage />
    </Suspense>
  );
}
