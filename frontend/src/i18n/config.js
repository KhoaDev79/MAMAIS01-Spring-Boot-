/** Ngôn ngữ hỗ trợ. Thêm ngôn ngữ mới: thêm mã vào LOCALES + 1 file trong locales/ + đăng ký ở LanguageProvider. */
export const LOCALES = ['vi', 'en'];
export const DEFAULT_LOCALE = 'vi';
/** Cookie lưu ngôn ngữ khách chọn (server đọc được → trang tải lên đúng ngôn ngữ, không nhấp nháy). */
export const LANG_COOKIE = 'mm_lang';
export const normalizeLocale = (v) => (LOCALES.includes(v) ? v : DEFAULT_LOCALE);
