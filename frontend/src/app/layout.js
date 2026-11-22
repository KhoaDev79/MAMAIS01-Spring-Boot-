import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import GoogleProvider from '@/components/GoogleProvider';
import SiteChrome from '@/components/layout/SiteChrome';
import { cookies } from 'next/headers';
import { LanguageProvider } from '@/i18n/LanguageProvider';
import { LANG_COOKIE, normalizeLocale } from '@/i18n/config';
import { translate } from '@/i18n/translate';
import { SITE_URL } from '@/lib/serverApi';

const inter = Inter({ subsets: ['latin'] });

export async function generateMetadata() {
  const lang = normalizeLocale((await cookies()).get(LANG_COOKIE)?.value);
  const description = translate(lang, 'site.description');
  return {
    metadataBase: new URL(SITE_URL), // link tương đối trong metadata (canonical, ảnh) → link đầy đủ
    title: 'MAMAÉ Atelier',
    description,
    // khung xem trước khi chia sẻ link (Facebook, Messenger, Zalo…)
    openGraph: { siteName: 'MAMAÉ Atelier', title: 'MAMAÉ Atelier', description, type: 'website', locale: lang === 'en' ? 'en_US' : 'vi_VN' },
  };
}

export default async function RootLayout({ children }) {
  // ngôn ngữ khách đã chọn (cookie) → trang tải lên đúng ngôn ngữ ngay từ đầu, không nhấp nháy
  const lang = normalizeLocale((await cookies()).get(LANG_COOKIE)?.value);
  return (
    <html lang={lang} suppressHydrationWarning data-scroll-behavior="smooth">
      <body className={`${inter.className} min-h-screen bg-white flex flex-col`}>
        <Toaster
          position="top-right"
          // Nằm dưới thanh header: không che nút Giỏ hàng / Tài khoản (khách vừa thêm hàng thường bấm mở giỏ ngay)
          containerStyle={{ top: 88 }}
          toastOptions={{
            duration: 3000,
            style: { background: '#FFFFFF', color: '#111111', border: '1px solid #E5E5E5', borderRadius: '0', fontSize: '13px' },
            success: { iconTheme: { primary: '#111111', secondary: '#fff' } },
          }}
        />
        <LanguageProvider initialLang={lang}>
          <GoogleProvider>
            <SiteChrome>{children}</SiteChrome>
          </GoogleProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
