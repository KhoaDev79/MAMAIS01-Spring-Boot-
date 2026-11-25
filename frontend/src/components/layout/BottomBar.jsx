"use client";
import { useT } from '@/i18n/LanguageProvider';

/**
 * Thanh cuối cùng của website: quốc gia bên trái; chọn ngôn ngữ (TIẾNG VIỆT | ENGLISH) + bản quyền bên phải.
 * Bấm ngôn ngữ → toàn website đổi ngay (LanguageProvider), lựa chọn được lưu (cookie).
 * Ngôn ngữ đang chọn: chữ đen; còn lại: xám, rê chuột → đậm dần.
 */
const ITEM = 'text-[10px] sm:text-[12px] lg:text-[13px] uppercase tracking-[0.02em] sm:tracking-[0.04em] whitespace-nowrap'; // điện thoại: cùng cỡ + giãn chữ với link footer (linkCls); từ sm giữ như cũ

export default function BottomBar() {
  const { t, lang, setLang } = useT();
  const option = (code) => (
    <button type="button" onClick={() => setLang(code)} aria-pressed={lang === code} lang={code}
      className={`${ITEM} py-2 -my-2 transition-colors duration-300 ${lang === code ? 'text-[#111]' : 'text-[#8A8A8A] hover:text-[#111]'}`}>
      {t(`bottom.${code}`)}
    </button>
  );

  return (
    <div className="bg-white px-4 sm:px-8 lg:px-14 py-5 sm:py-0 sm:h-[88px] flex items-center justify-between gap-3">
      <span className={`${ITEM} text-[#111]`}>{t('bottom.country')}</span>
      <div className="flex flex-wrap items-center justify-end gap-x-3 sm:gap-x-4 gap-y-2">
        <div role="group" aria-label={t('bottom.langAria')} className="flex items-center gap-x-3 sm:gap-x-4">
          {option('vi')}
          <span aria-hidden className={`${ITEM} text-[#C8C8C8]`}>|</span>
          {option('en')}
        </div>
        <span className={`${ITEM} text-[#111] ml-1 sm:ml-4`}>{t('bottom.rights')}</span>
      </div>
    </div>
  );
}
