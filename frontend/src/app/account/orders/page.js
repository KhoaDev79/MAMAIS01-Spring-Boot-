import { pageTitle } from '@/i18n/server';
import OrdersSection from '@/components/account/OrdersSection';

export const generateMetadata = pageTitle('meta.orders');

export default function Page() {
  return <OrdersSection />;
}
