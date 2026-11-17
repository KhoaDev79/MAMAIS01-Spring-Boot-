import { pageTitle } from '@/i18n/server';
import MembershipSection from '@/components/account/MembershipSection';

export const generateMetadata = pageTitle('meta.membership');

export default function Page() {
  return <MembershipSection />;
}
