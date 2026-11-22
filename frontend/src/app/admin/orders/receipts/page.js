import { Suspense } from 'react';
import OrderReceiptPage from '@/components/admin/pages/OrderReceiptPage';

export const metadata = {
  title: 'MAMAÉ Atelier - In hóa đơn bán hàng',
};

// useSearchParams (danh sách đơn cần in) → bọc Suspense theo khuyến nghị của Next
export default function Page() {
  return (
    <Suspense fallback={null}>
      <OrderReceiptPage />
    </Suspense>
  );
}
