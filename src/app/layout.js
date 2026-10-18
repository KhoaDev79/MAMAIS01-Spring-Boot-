import { Inter } from 'next/font/google';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/layout/CartDrawer';
import { Toaster } from 'react-hot-toast';
import GoogleProvider from '@/components/GoogleProvider';
import Chatbot from '@/components/ui/Chatbot';
import AuthSync from '@/components/AuthSync';
import HideOnRoutes from '@/components/layout/HideOnRoutes';

// Trang admin và trang đăng nhập có layout riêng, không dùng header/footer của storefront
const NO_STOREFRONT_CHROME = ['/admin', '/auth'];
const NO_STOREFRONT_WIDGETS = ['/admin'];

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'MAMAIS01',
  description: 'MAMAIS01',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi" suppressHydrationWarning data-scroll-behavior="smooth">
      <body className={`${inter.className} min-h-screen bg-white flex flex-col`}>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: { background: '#FFFFFF', color: '#111111', border: '1px solid #E5E5E5', borderRadius: '0', fontSize: '13px' },
            success: { iconTheme: { primary: '#111111', secondary: '#fff' } },
          }}
        />
        <GoogleProvider>
          <AuthSync />
          <HideOnRoutes paths={NO_STOREFRONT_CHROME}>
            <Header />
          </HideOnRoutes>
          <main className="flex-grow">{children}</main>
          <HideOnRoutes paths={NO_STOREFRONT_CHROME}>
            <Footer />
          </HideOnRoutes>
          <HideOnRoutes paths={NO_STOREFRONT_WIDGETS}>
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
          </HideOnRoutes>
        </GoogleProvider>
      </body>
    </html>
  );
}
