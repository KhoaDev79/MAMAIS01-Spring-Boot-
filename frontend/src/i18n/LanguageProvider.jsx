"use client";
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LANG_COOKIE, DEFAULT_LOCALE, normalizeLocale } from './config';
import { translate } from './translate';

export { translate };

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
