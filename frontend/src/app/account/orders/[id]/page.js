import { pageTitle } from '@/i18n/server';
import OrderDetailSection from '@/components/account/OrderDetailSection';

export const generateMetadata = pageTitle('meta.orderDetail');

export default function Page() {
  return <OrderDetailSection />;
}
