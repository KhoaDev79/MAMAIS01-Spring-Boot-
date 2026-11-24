import { pageTitle } from '@/i18n/server';
import ShopPage from '@/components/pages/ShopPage';
import { ShopPageSkeleton } from '@/components/ui/Skeleton';
import { Suspense } from 'react';

export const generateMetadata = pageTitle('meta.shop');

export default function Page() {
  return (
    <Suspense fallback={<ShopPageSkeleton />}>
      <ShopPage />
    </Suspense>
  );
}
