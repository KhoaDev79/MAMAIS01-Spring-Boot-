import { pageTitle } from '@/i18n/server';
import ShopPage from '@/components/pages/ShopPage';
import { Suspense } from 'react';

export const generateMetadata = pageTitle('meta.shop');

export default function Page() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ShopPage />
    </Suspense>
  );
}
