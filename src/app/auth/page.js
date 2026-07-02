import AuthPage from '@/components/pages/AuthPage';
import { Suspense } from 'react';

export const metadata = {
  title: 'MAMAIS01 - Sign In / Sign Up',
};

export default function Page() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AuthPage />
    </Suspense>
  );
}
