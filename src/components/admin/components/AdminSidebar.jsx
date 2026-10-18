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
];

const AdminSidebar = () => {
  const pathname = usePathname();

  return (
    <aside className="w-56 h-screen sticky top-0 shrink-0 bg-white flex flex-col" style={{ borderRight: '1px solid #E5E5E5' }}>
      {/* Logo — cùng chiều cao h-24 với AdminHeader để 2 đường kẻ thẳng hàng */}
      <div className="h-24 shrink-0 px-6 flex flex-col justify-center" style={{ borderBottom: '1px solid #E5E5E5' }}>
        <Link href="/admin" className="leading-none">
          <Logo variant="dark" size="md" />
        </Link>
        <span className="text-[10px] tracking-[0.2em] text-[#6B6B6B] uppercase mt-1.5">
          Admin Panel
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-6 overflow-y-auto">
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
    </aside>
  );
};

export default AdminSidebar;
