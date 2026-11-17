import { pageTitle } from '@/i18n/server';
import SecuritySection from '@/components/account/SecuritySection';

export const generateMetadata = pageTitle('meta.security');

export default function Page() {
  return <SecuritySection />;
}
