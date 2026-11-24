import { pageTitle } from '@/i18n/server';
import AuthPage from '@/components/pages/AuthPage';
import { Suspense } from 'react';

export const generateMetadata = pageTitle('meta.signIn');

export default function Page() {
  // chờ đọc tham số URL → nền trắng trơn (không hiện chữ "Loading...")
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <AuthPage />
    </Suspense>
  );
}
