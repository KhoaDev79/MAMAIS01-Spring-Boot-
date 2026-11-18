import { SITE_URL } from '@/lib/serverApi';

/** robots.txt: cho Google đọc các trang công khai, chặn trang quản trị / tài khoản / thanh toán / API. */
export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/checkout', '/auth', '/orders', '/wishlist', '/profile', '/api/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
