const fs = require('fs');
const path = require('path');

const createDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const writePage = (dir, componentName, importPath, title) => {
  createDir(dir);
  const code = `import ${componentName} from '${importPath}';

export const metadata = {
  title: 'MAMAIS01 - ${title}',
};

export default function Page() {
  return <${componentName} />;
}
`;
  fs.writeFileSync(path.join(dir, 'page.js'), code, 'utf8');
};

const appDir = path.join(__dirname, 'src/app');

// Public Pages
writePage(appDir, 'HomePage', '@/components/pages/HomePage', 'Trang chủ');
writePage(path.join(appDir, 'shop'), 'ShopPage', '@/components/pages/ShopPage', 'Cửa hàng');
writePage(path.join(appDir, 'products/[slug]'), 'ProductDetailPage', '@/components/pages/ProductDetailPage', 'Chi tiết sản phẩm');
writePage(path.join(appDir, 'auth'), 'AuthPage', '@/components/pages/AuthPage', 'Đăng nhập / Đăng ký');
writePage(path.join(appDir, 'checkout'), 'CheckoutPage', '@/components/pages/CheckoutPage', 'Thanh toán');
writePage(path.join(appDir, 'orders'), 'OrdersPage', '@/components/pages/OrdersPage', 'Đơn hàng của tôi');
writePage(path.join(appDir, 'orders/[id]'), 'OrderDetailPage', '@/components/pages/OrderDetailPage', 'Chi tiết đơn hàng');
writePage(path.join(appDir, 'profile'), 'ProfilePage', '@/components/pages/ProfilePage', 'Hồ sơ');
writePage(path.join(appDir, 'wishlist'), 'WishlistPage', '@/components/pages/WishlistPage', 'Yêu thích');

// Admin Pages
const adminDir = path.join(appDir, 'admin');
writePage(adminDir, 'DashboardPage', '@/components/admin/pages/DashboardPage', 'Admin Dashboard');
writePage(path.join(adminDir, 'products'), 'ProductsPage', '@/components/admin/pages/ProductsPage', 'Quản lý Sản phẩm');
writePage(path.join(adminDir, 'orders'), 'OrdersPage', '@/components/admin/pages/OrdersPage', 'Quản lý Đơn hàng');
writePage(path.join(adminDir, 'customers'), 'CustomersPage', '@/components/admin/pages/CustomersPage', 'Quản lý Khách hàng');
writePage(path.join(adminDir, 'coupons'), 'CouponsPage', '@/components/admin/pages/CouponsPage', 'Quản lý Mã giảm giá');
writePage(path.join(adminDir, 'reports'), 'ReportsPage', '@/components/admin/pages/ReportsPage', 'Báo cáo doanh thu');

// Layouts
const rootLayoutCode = `import { Inter } from 'next/font/google';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/layout/CartDrawer';
import { Toaster } from 'react-hot-toast';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'MAMAIS01 - Thời trang thiết kế',
  description: 'MAMAIS01 - Thương hiệu thời trang thiết kế',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body className={\`\${inter.className} min-h-screen bg-white flex flex-col\`}>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: { background: '#FFFFFF', color: '#111111', border: '1px solid #E5E5E5', borderRadius: '0', fontSize: '13px' },
            success: { iconTheme: { primary: '#111111', secondary: '#fff' } },
          }}
        />
        <Header />
        <main className="flex-grow">{children}</main>
        <Footer />
        <CartDrawer />
      </body>
    </html>
  );
}
`;
fs.writeFileSync(path.join(appDir, 'layout.js'), rootLayoutCode, 'utf8');

const adminLayoutCode = `import AdminSidebar from '@/components/admin/components/AdminSidebar';

export const metadata = {
  title: 'MAMAIS01 - Admin Panel',
};

export default function AdminLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-white">
      <AdminSidebar />
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
`;
fs.writeFileSync(path.join(adminDir, 'layout.js'), adminLayoutCode, 'utf8');

console.log('Pages routing generated.');
