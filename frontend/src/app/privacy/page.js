import { getServerLang } from '@/i18n/server';
import { translate } from '@/i18n/translate';
import PrivacyPage from '@/components/pages/PrivacyPage';

export async function generateMetadata() {
  const lang = await getServerLang();
  return {
    title: `${translate(lang, 'metaExtra.privacy')} — MAMAÉ Atelier`,
    description: translate(lang, 'metaExtra.privacyDesc'),
  };
}

export default function Page() {
  return <PrivacyPage />;
}
