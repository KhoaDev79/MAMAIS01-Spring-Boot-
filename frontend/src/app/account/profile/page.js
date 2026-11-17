import { pageTitle } from '@/i18n/server';
import ProfileSection from '@/components/account/ProfileSection';

export const generateMetadata = pageTitle('meta.profile');

export default function Page() {
  return <ProfileSection />;
}
