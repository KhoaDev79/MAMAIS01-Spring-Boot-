import ShopPage from '@/components/pages/ShopPage';
import { Suspense } from 'react';

export const metadata = {
  title: 'MAMAIS01 - Cửa hàng',
};

export default function Page() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ShopPage />
    </Suspense>
  );
}
