"use client";
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LANG_COOKIE, DEFAULT_LOCALE, normalizeLocale } from './config';
import vi from './locales/vi';
import en from './locales/en';

const DICTS = { vi, en };
const lookup = (dict, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), dict);

/**
 * Lấy bản dịch theo key dạng 'nav.shop'. Thiếu ở ngôn ngữ đang chọn → dùng tiếng Việt → cuối cùng trả về chính key.
 * `vars`: thay {ten} trong chuỗi, vd t('cart.count', { n: 2 }). Key trỏ tới mảng / object thì trả nguyên mảng / object.
 */
export function translate(lang, key, vars) {
  let s = lookup(DICTS[lang], key);
  if (s == null) s = lookup(DICTS[DEFAULT_LOCALE], key);
  if (s == null) return key;
  if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

const LanguageContext = createContext({
  lang: DEFAULT_LOCALE,
  setLang: () => {},
  t: (key, vars) => translate(DEFAULT_LOCALE, key, vars),
});

/**
 * Ngôn ngữ của toàn website. `initialLang` do layout đọc từ cookie → lần vẽ đầu đã đúng ngôn ngữ.
 * Đổi ngôn ngữ: cập nhật ngay (không tải lại trang), lưu cookie 1 năm, đổi <html lang>, làm mới phần server (tiêu đề tab).
 */
export function LanguageProvider({ initialLang, children }) {
  const router = useRouter();
  const [lang, setLangState] = useState(() => normalizeLocale(initialLang));

  const setLang = useCallback((next) => {
    const l = normalizeLocale(next);
    setLangState(l);
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l;
    router.refresh();
  }, [router]);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Trong component: const { t, lang, setLang } = useT(); */
export const useT = () => useContext(LanguageContext);
