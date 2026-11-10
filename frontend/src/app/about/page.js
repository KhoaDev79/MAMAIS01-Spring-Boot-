import AboutPage from '@/components/pages/AboutPage';
import { Suspense } from 'react';

export const metadata = {
  title: 'MAMAIS01 - Về Chúng Tôi',
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white"></div>}>
      <AboutPage />
    </Suspense>
  );
}
