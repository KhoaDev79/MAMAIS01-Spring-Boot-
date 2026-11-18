import { pageTitle } from '@/i18n/server';
import CheckoutPage from '@/components/pages/CheckoutPage';

export const generateMetadata = pageTitle('meta.checkout');

export default function Page() {
  return <CheckoutPage />;
}
