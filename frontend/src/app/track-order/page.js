import { Suspense } from 'react';
import { pageTitle } from '@/i18n/server';
import TrackOrderPage from '@/components/pages/TrackOrderPage';

export const generateMetadata = pageTitle('meta.trackOrder');

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TrackOrderPage />
    </Suspense>
  );
}
