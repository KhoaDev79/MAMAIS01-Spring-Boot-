import { getServerLang } from '@/i18n/server';
import { translate } from '@/i18n/translate';
import StoreMap from '@/components/ui/StoreMap';
import LogoHomeLink from '@/components/layout/LogoHomeLink';
import {
  STORE_EMAIL, STORE_PHONE, STORE_PHONE_TEL, STORE_ADDRESS_LINES, DIRECTIONS_URL, SOCIAL_LINKS,
} from '@/lib/storeInfo';

export async function generateMetadata() {
  const lang = await getServerLang();
  return {
    title: `${translate(lang, 'metaExtra.contact')} — MAMAÉ Atelier`,
  };
}

const LABEL = 'text-[10px] sm:text-[11px] uppercase tracking-[0.06em] sm:tracking-[0.08em] text-[#8A8A8A]';
const LINK = 'hover:opacity-50 transition-opacity';

/** 1 dòng: nhãn nhỏ bên trái, nội dung bên phải (bấm được), kẻ mảnh phía trên. */
function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)] gap-4 sm:gap-6 py-4 sm:py-6 border-t border-[#E5E5E5]">
      <p className={`${LABEL} pt-px sm:pt-0.5`}>{label}</p>
      <div className="text-[11px] sm:text-[15px] leading-relaxed text-[#111] min-w-0">{children}</div>
    </div>
  );
}

/**
 * Trang Liên hệ — tối giản: tiêu đề nhỏ, 4 dòng (email, điện thoại, showroom, mạng xã hội) — chính nội dung là link
 * (gửi email / gọi / chỉ đường) — và bản đồ bên phải. Không thanh menu / footer (SiteChrome) — nội dung nằm giữa 1 màn hình, logo nhỏ ở góc để về trang chủ. Thông tin cửa hàng: lib/storeInfo.js.
 */
export default async function ContactPage() {
  const lang = await getServerLang();
  const t = (k) => translate(lang, `contactPage.${k}`);

  return (
    <div className="min-h-screen bg-white text-[#111] px-4 sm:px-8 lg:px-12 flex flex-col">
      {/* trang không có thanh menu → logo nhỏ để quay về trang chủ */}
      <LogoHomeLink className="max-w-[1400px] w-full mx-auto" />
      <div className="flex-1 flex items-center py-10 sm:py-16">
      <div className="max-w-[1400px] w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-20 items-start">
        <div>
          <h1 className="text-[11px] sm:text-[13px] uppercase tracking-[0.08em] mb-6 sm:mb-8">{t('kicker')}</h1>
          <div className="border-b border-[#E5E5E5]">
            <Row label={t('emailLabel')}>
              <a href={`mailto:${STORE_EMAIL}`} className={`break-all ${LINK}`}>{STORE_EMAIL}</a>
            </Row>
            <Row label={t('phoneLabel')}>
              <a href={`tel:${STORE_PHONE_TEL}`} className={`tabular-nums ${LINK}`}>{STORE_PHONE}</a>
            </Row>
            <Row label={t('addressLabel')}>
              <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" className={`block ${LINK}`}>
                <address className="not-italic">
                  {STORE_ADDRESS_LINES.map((l) => <span key={l} className="block">{l}</span>)}
                </address>
              </a>
            </Row>
            <Row label={t('socialLabel')}>
              <ul className="flex flex-wrap gap-x-4 sm:gap-x-6 gap-y-1">
                {SOCIAL_LINKS.map((s) => (
                  <li key={s.label}><a href={s.href} target="_blank" rel="noopener noreferrer" className={LINK}>{s.label}</a></li>
                ))}
              </ul>
            </Row>
          </div>
        </div>

        {/* Bản đồ: bấm vào → Google Maps chỉ đường */}
        <div>
          <StoreMap frameClass="aspect-[4/3]" showLink={false} overlayLink />
        </div>
      </div>
      </div>
    </div>
  );
}
