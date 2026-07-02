"use client";
import Link from 'next/link';;
import Logo from '@/components/ui/Logo';

const NAV_ITEMS = [
  { to: '/admin', label: 'DASHBOARD', end: true },
  { to: '/admin/products', label: 'PRODUCTS' },
  { to: '/admin/orders', label: 'ORDERS' },
  { to: '/admin/customers', label: 'CUSTOMERS' },
  { to: '/admin/coupons', label: 'COUPONS' },
  { to: '/admin/reports', label: 'REPORTS' },
];

const AdminSidebar = () => (
  <aside className="w-56 min-h-screen bg-white flex flex-col" style={{ borderRight: '1px solid #E5E5E5' }}>
    {/* Logo */}
    <div className="px-6 py-6" style={{ borderBottom: '1px solid #E5E5E5' }}>
      <div className="flex flex-col">
        <Link href="/admin">
          <Logo variant="dark" size="sm" />
        </Link>
        <span className="text-[10px] tracking-widest text-[#6B6B6B] uppercase mt-1">
          Admin Panel
        </span>
      </div>
    </div>

    {/* Nav */}
    <nav className="flex-1 py-6">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `block py-3 px-6 text-xs tracking-widest uppercase transition-all duration-150 ${
              isActive
                ? 'text-[#111] font-medium border-l-2 border-[#111]'
                : 'text-[#6B6B6B] hover:bg-[#F5F5F5] border-l-2 border-transparent'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>

    {/* Footer */}
    <div className="px-6 py-6" style={{ borderTop: '1px solid #E5E5E5' }}>
      <NavLink to="/" className="text-[10px] tracking-widest text-[#6B6B6B] uppercase hover:text-[#111] transition-colors duration-150">
        ← RETURN TO STORE
      </NavLink>
    </div>
  </aside>
);

export default AdminSidebar;
