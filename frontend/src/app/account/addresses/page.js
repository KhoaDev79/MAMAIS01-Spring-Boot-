import { pageTitle } from '@/i18n/server';
import AddressesSection from '@/components/account/AddressesSection';

export const generateMetadata = pageTitle('meta.addresses');

export default function Page() {
  return <AddressesSection />;
}
