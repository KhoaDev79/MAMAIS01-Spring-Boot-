"use client";
import { useCallback, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import Logo from '@/components/ui/Logo';
import useAuthStore from '@/store/useAuthStore';
import Sheet, { SheetButton } from '@/components/account/Sheet';

const NAV_ITEMS = [
  { href: '/admin', label: 'DASHBOARD', exact: true },
  { href: '/admin/products', label: 'PRODUCTS' },
  { href: '/admin/product-grid', label: 'PRODUCT GRID' },
  { href: '/admin/inventory', label: 'INVENTORY' },
  { href: '/admin/orders', label: 'ORDERS' },
  { href: '/admin/customers', label: 'CUSTOMERS' },
  { href: '/admin/coupons', label: 'COUPONS' },
  { href: '/admin/promotions', label: 'PROMOTIONS' },
  { href: '/admin/collections', label: 'COLLECTIONS' },
  { href: '/admin/reports', label: 'REPORTS' },
  { href: '/admin/analytics', label: 'ANALYTICS' },
  { href: '/admin/events', label: 'EMAIL & EVENTS' },
];

const AdminSidebar = () => {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useAuthStore((st) => st.logout);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const closeConfirm = useCallback(() => setConfirmOpen(false), []);

  const doLogout = () => {
    setConfirmOpen(false);
    logout();
    router.push('/');
  };

  return (
    <aside className="print:hidden w-56 shrink-0 h-screen sticky top-0 overflow-y-auto bg-white flex flex-col" style={{ borderRight: '1px solid #E5E5E5' }}>
      {/* Logo */}
      <div className="px-6 py-6" style={{ borderBottom: '1px solid #E5E5E5' }}>
        <div className="flex flex-col">
          {/* logo vừa bề ngang cột (~156px) */}
          <Link href="/admin" aria-label="Về Dashboard">
            <Logo variant="dark" size="lg" />
          </Link>
          <span className="text-[10px] tracking-normal text-[#6B6B6B] uppercase mt-2">
            Admin Panel
          </span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-6">
        {NAV_ITEMS.map((item) => {
          const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`block py-3 px-6 text-xs tracking-normal uppercase transition-all duration-150 ${
                isActive
                  ? 'text-[#111] font-medium border-l-2 border-[#111]'
                  : 'text-[#6B6B6B] hover:bg-[#F5F5F5] border-l-2 border-transparent'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer — tên + vai trò admin đã có ở góc phải thanh trên (AdminHeader) → ở đây chỉ còn nút đăng xuất */}
      <div className="px-6 py-5" style={{ borderTop: '1px solid #E5E5E5' }}>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="w-full flex items-center justify-center gap-2 h-9 text-[11px] font-medium tracking-normal uppercase text-[#111] border border-[#111] hover:bg-[#111] hover:text-white transition-colors duration-150"
        >
          <LogOut size={14} strokeWidth={1.5} />
          Đăng xuất
        </button>
      </div>

      <Sheet
        open={confirmOpen}
        onClose={closeConfirm}
        title="Đăng xuất"
        description="Bạn chắc chắn muốn đăng xuất khỏi trang quản trị?"
        footer={<>
          <SheetButton variant="secondary" onClick={closeConfirm}>Hủy</SheetButton>
          <SheetButton onClick={doLogout}>Đăng xuất</SheetButton>
        </>}
      />
    </aside>
  );
};

export default AdminSidebar;
