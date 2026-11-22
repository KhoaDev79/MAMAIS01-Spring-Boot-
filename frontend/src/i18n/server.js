import { cookies } from 'next/headers';
import { LANG_COOKIE, normalizeLocale } from './config';
import { translate } from './translate';

/** Dùng trong server component / generateMetadata: ngôn ngữ đọc từ cookie. */
export async function getServerLang() {
  return normalizeLocale((await cookies()).get(LANG_COOKIE)?.value);
}

/** Tiêu đề tab theo ngôn ngữ: export const generateMetadata = pageTitle('meta.orders'); */
export const pageTitle = (key) => async () => ({ title: `${translate(await getServerLang(), key)} — MAMAÉ Atelier` });
