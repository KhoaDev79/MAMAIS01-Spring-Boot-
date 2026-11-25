import { Inter } from 'next/font/google';
import { preconnect } from 'react-dom';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import GoogleProvider from '@/components/GoogleProvider';
import SiteChrome from '@/components/layout/SiteChrome';
import { cookies } from 'next/headers';
import { LanguageProvider } from '@/i18n/LanguageProvider';
import { LANG_COOKIE, normalizeLocale } from '@/i18n/config';
import { translate } from '@/i18n/translate';
import { SITE_URL, fetchBackendFresh } from '@/lib/serverApi';
import { SiteImagesProvider } from '@/lib/siteImages';
import { PromotionsProvider } from '@/lib/promotions';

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
  // mở sẵn kết nối tới CDN ảnh (DNS + TLS) ngay khi trang bắt đầu tải → ảnh đầu tiên về sớm hơn ~0,1–0,3 giây
  preconnect('https://res.cloudinary.com');
  // ảnh admin đã thay (ảnh vị trí website) tải sẵn ở server → trang hiện đúng ảnh ngay, không nháy ảnh gốc rồi mới đổi
  // + chương trình khuyến mãi đang chạy (Navbar, thanh chữ chạy) — tải SONG SONG, không làm trang chậm thêm.
  //   null (backend lỗi / chậm) → undefined: trình duyệt tự tải lại
  const [siteImagesData, promotions] = await Promise.all([
    fetchBackendFresh('/site-images'),
    fetchBackendFresh('/promotions/active'),
  ]);
  const siteImages = siteImagesData?.images;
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
            <SiteImagesProvider images={siteImages}>
              <PromotionsProvider initial={promotions ?? undefined}>
                <SiteChrome>{children}</SiteChrome>
              </PromotionsProvider>
            </SiteImagesProvider>
          </GoogleProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
