"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from '@/components/ui/Logo';

const NAV_ITEMS = [
  { href: '/admin', label: 'DASHBOARD', exact: true },
  { href: '/admin/products', label: 'PRODUCTS' },
  { href: '/admin/product-grid', label: 'PRODUCT GRID' },
  { href: '/admin/orders', label: 'ORDERS' },
  { href: '/admin/customers', label: 'CUSTOMERS' },
  { href: '/admin/coupons', label: 'COUPONS' },
  { href: '/admin/collections', label: 'COLLECTIONS' },
  { href: '/admin/reports', label: 'REPORTS' },
  { href: '/admin/analytics', label: 'ANALYTICS' },
  { href: '/admin/events', label: 'EMAIL & EVENTS' },
];

const AdminSidebar = () => {
  const pathname = usePathname();

  return (
    <aside className="w-56 min-h-screen bg-white flex flex-col" style={{ borderRight: '1px solid #E5E5E5' }}>
      {/* Logo */}
      <div className="px-6 py-6" style={{ borderBottom: '1px solid #E5E5E5' }}>
        <div className="flex flex-col">
          <Link href="/admin">
            <Logo variant="dark" size="sm" />
          </Link>
          <span className="text-[10px] tracking-normal text-[#6B6B6B] uppercase mt-1">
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

      {/* Footer */}
      <div className="px-6 py-6" style={{ borderTop: '1px solid #E5E5E5' }}>
        <Link href="/" className="text-[10px] tracking-normal text-[#6B6B6B] uppercase hover:text-[#111] transition-colors duration-150">
          ← RETURN TO STORE
        </Link>
      </div>
    </aside>
  );
};

export default AdminSidebar;
