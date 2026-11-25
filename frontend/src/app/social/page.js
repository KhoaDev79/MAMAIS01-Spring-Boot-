import { getServerLang } from '@/i18n/server';
import { translate } from '@/i18n/translate';
export async function generateMetadata() {
  const lang = await getServerLang();
  return {
    title: `${translate(lang, 'metaExtra.social')} — MAMAÉ Atelier`,
  };
}

export default async function SocialPage() {
  const lang = await getServerLang();
  const t = (k) => translate(lang, k);
  const socials = [
    { name: 'Facebook', url: 'https://www.facebook.com/minh.khoa.908020/' },
    { name: 'Instagram', url: 'https://www.instagram.com/_oow.kah?igsh=MzlwYXp3YjRhejZo&utm_source=qr' },
    { name: 'TikTok', url: 'https://www.tiktok.com/@_oow.kah?_r=1&_t=ZS-97hxiIRSJ76' },
  ];

  return (
    <div className="min-h-screen bg-white pt-32 pb-16 px-4 sm:px-6 lg:px-12 text-black">
      <div className="max-w-[1400px] mx-auto">
        
        <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-8 md:gap-16 items-start">
          <div>
            <h2 className="text-[15px] sm:text-4xl md:text-5xl lg:text-6xl font-black uppercase leading-tight tracking-tight">
              {t('socialPage.line1')}<br />{t('socialPage.line2')}
            </h2>
          </div>
          <div className="flex flex-col">
            <div className="text-[15px] sm:text-4xl md:text-5xl lg:text-6xl font-black uppercase leading-tight tracking-tight">
              <a href="https://www.instagram.com/_oow.kah?igsh=MzlwYXp3YjRhejZo&utm_source=qr" target="_blank" rel="noopener noreferrer" className="hover:text-gray-600 transition-colors">
                INSTAGRAM | @_OOW.KAH
              </a>
              <br />
              <a href="https://www.facebook.com/minh.khoa.908020/" target="_blank" rel="noopener noreferrer" className="hover:text-gray-600 transition-colors">
                FACEBOOK MAMAÉ ATELIER
              </a>
              <br />
              <a href="https://www.tiktok.com/@_oow.kah?_r=1&_t=ZS-97hxiIRSJ76" target="_blank" rel="noopener noreferrer" className="hover:text-gray-600 transition-colors">
                TIKTOK @_OOW.KAH
              </a>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
