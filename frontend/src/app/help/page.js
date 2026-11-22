import { getServerLang } from '@/i18n/server';
import { translate } from '@/i18n/translate';
import HelpPage from '@/components/pages/HelpPage';

export async function generateMetadata() {
  const lang = await getServerLang();
  return {
    title: `${translate(lang, 'metaExtra.help')} — MAMAÉ Atelier`,
    description: translate(lang, 'metaExtra.helpDesc'),
  };
}

export default function Page() {
  return <HelpPage />;
}
