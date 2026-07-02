import { Inter } from 'next/font/google';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/layout/CartDrawer';
import { Toaster } from 'react-hot-toast';
import GoogleProvider from '@/components/GoogleProvider';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'MAMAIS01 - Thời trang thiết kế',
  description: 'MAMAIS01 - Thương hiệu thời trang thiết kế',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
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
          <Header />
          <main className="flex-grow">{children}</main>
          <Footer />
          <CartDrawer />
        </GoogleProvider>
      </body>
    </html>
  );
}
