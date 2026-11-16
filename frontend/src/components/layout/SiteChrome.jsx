"use client";
import { usePathname } from 'next/navigation';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/layout/CartDrawer';
import Chatbot from '@/components/chatbot/Chatbot';
import TrackingProvider from '@/components/tracking/TrackingProvider';

/**
 * Khung chung của cửa hàng (thanh điều hướng, footer, giỏ hàng, Messenger, chatbot, tracking).
 * Không dùng khung này (trang tự chiếm trọn màn hình):
 * - `/admin`: admin chỉ thấy Dashboard (chủ shop chốt 15/11);
 * - `/auth`: trang đăng nhập / đăng ký toàn màn hình, không bị thanh menu + footer chèn khoảng trắng.
 */
const BARE = ['/admin', '/auth'];
export default function SiteChrome({ children }) {
  const pathname = usePathname();
  if (BARE.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return <main className="flex-grow">{children}</main>;

  return (
    <>
      <Header />
      <main className="flex-grow">{children}</main>
      {/* Trang chủ tự có khối chân trang kiểu tạp chí (THE NEW, bản tin, pháp lý) */}
      {pathname !== '/' && <Footer />}
      <CartDrawer />

      {/* Messenger Button */}
      <a
        href="https://www.facebook.com/minh.khoa.908020/"
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 w-10 h-10 md:w-12 md:h-12 flex items-center justify-center hover:scale-110 transition-transform duration-300 mix-blend-difference"
        aria-label="Chat on Messenger"
      >
        <img
          src="/messenger-color.svg"
          alt="Messenger"
          className="w-full h-full"
          style={{ filter: 'brightness(0) invert(1)' }}
        />
      </a>

      {/* AI Chatbot */}
      <Chatbot />

      {/* User tracking: ghi lượt xem trang + banner xin đồng ý */}
      <TrackingProvider />
    </>
  );
}
