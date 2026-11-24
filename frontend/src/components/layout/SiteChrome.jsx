"use client";
import { usePathname } from 'next/navigation';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import BottomBar from '@/components/layout/BottomBar';
import CartDrawer from '@/components/layout/CartDrawer';
import Chatbot from '@/components/chatbot/Chatbot';
import TrackingProvider from '@/components/tracking/TrackingProvider';
import ImageProtection from '@/components/layout/ImageProtection';

/**
 * Khung chung của cửa hàng (thanh điều hướng, footer, giỏ hàng, hộp Trợ giúp, tracking).
 * Không dùng khung này (trang tự chiếm trọn màn hình):
 * - `/admin`: admin chỉ thấy Dashboard (chủ shop chốt 15/11);
 * - `/auth`: trang đăng nhập / đăng ký toàn màn hình, không bị thanh menu + footer chèn khoảng trắng.
 * - `/contact`, `/privacy`: trang Liên hệ / chính sách — không thanh menu, không footer (logo nhỏ ở góc để về trang chủ).
 */
const BARE = ['/admin', '/auth'];
/** Không thanh menu / footer nhưng vẫn giữ giỏ hàng, trợ lý AI, tracking. */
const NO_CHROME = ['/contact', '/privacy'];
export default function SiteChrome({ children }) {
  const pathname = usePathname();
  if (BARE.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return <main className="flex-grow">{children}</main>;
  const noChrome = NO_CHROME.includes(pathname);

  return (
    <>
      {!noChrome && <Header />}
      <main className="flex-grow">{children}</main>
      {/* Trang chủ tự có khối chân trang kiểu tạp chí (THE NEW, bản tin, pháp lý) */}
      {pathname !== '/' && !noChrome && <Footer />}
      {/* Thanh cuối cùng (mọi trang, kể cả trang chủ) */}
      {!noChrome && <BottomBar />}
      <CartDrawer />

      {/* Hộp trợ lý AI (chatbot) — mở từ trang Trợ giúp (/help); Messenger nằm trong hộp */}
      <Chatbot />

      {/* User tracking: ghi lượt xem trang + banner xin đồng ý */}
      <TrackingProvider />

      {/* Hạn chế lưu ảnh: chặn chuột phải / kéo / giữ lâu trên ảnh và video */}
      <ImageProtection />
    </>
  );
}
