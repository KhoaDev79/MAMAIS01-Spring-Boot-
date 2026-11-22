import { getServerLang } from '@/i18n/server';
import { translate } from '@/i18n/translate';
export async function generateMetadata() {
  const lang = await getServerLang();
  return {
    title: `${translate(lang, 'metaExtra.contact')} — MAMAÉ Atelier`,
  };
}

export default async function ContactPage() {
  const lang = await getServerLang();
  const t = (k) => translate(lang, k);
  return (
    <div className="min-h-screen bg-white pt-32 pb-16 px-4 sm:px-6 lg:px-12 text-black">
      <div className="max-w-[1400px] mx-auto flex flex-col gap-16 md:gap-24">
        
        <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-8 md:gap-16 items-start">
          <div>
            <h2 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black uppercase leading-tight tracking-tight">
              {t('contactPage.follow')}<br />{t('contactPage.email')}
            </h2>
          </div>
          <div>
            <a href="mailto:contact@mamae.com" className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black lowercase leading-tight tracking-tight hover:text-gray-600 transition-colors">
              contact@mamae.com
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-8 md:gap-16 items-start">
          <div>
            <h2 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black uppercase leading-tight tracking-tight">
              {t('contactPage.office')}<br />{t('contactPage.showroom')}
            </h2>
          </div>
          <div>
            <div className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black uppercase leading-tight tracking-tight">
              MAMAÉ Atelier<br />
              496/32/15 DƯƠNG QUẢNG HÀM<br />
              PHƯỜNG AN NHƠN, QUẬN GÒ VẤP<br />
              HCMC, VIETNAM 70000<br />
              <a href="tel:+84387466222" className="hover:text-gray-600 transition-colors mt-2 block">+84 387 466 222</a>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
