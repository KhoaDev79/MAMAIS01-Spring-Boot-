import { Suspense } from 'react';
import ShippingLabelsPage from '@/components/admin/pages/ShippingLabelsPage';

export const metadata = {
  title: 'MAMAIS01 - In tem giao hàng',
};

// useSearchParams (danh sách đơn cần in) → bọc Suspense theo khuyến nghị của Next
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ShippingLabelsPage />
    </Suspense>
  );
}
