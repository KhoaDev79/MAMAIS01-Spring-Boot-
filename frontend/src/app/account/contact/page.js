import { pageTitle } from '@/i18n/server';
import ContactSection from '@/components/account/ContactSection';

export const generateMetadata = pageTitle('meta.contact');

export default function Page() {
  return <ContactSection />;
}
