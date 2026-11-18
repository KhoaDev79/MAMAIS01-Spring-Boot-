import { pageTitle } from '@/i18n/server';
import CollectionsPage from '@/components/pages/CollectionsPage';

export const generateMetadata = pageTitle('meta.collections');

export default function Page() {
  return <CollectionsPage />;
}
