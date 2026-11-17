import { pageTitle } from '@/i18n/server';
import AuthPage from '@/components/pages/AuthPage';
import { Suspense } from 'react';

export const generateMetadata = pageTitle('meta.signIn');

export default function Page() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AuthPage />
    </Suspense>
  );
}
