import { DEFAULT_LOCALE } from './config';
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
