"use client";
import { useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import useAuthStore from '@/store/useAuthStore';
import useClickOutside from '@/hooks/useClickOutside';

const UserMenu = ({ iconColor, hoverColor }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const { user, logout } = useAuthStore();

  useClickOutside(menuRef, () => setIsOpen(false));

  const handleLogout = () => {
    setIsOpen(false);
    logout();
    // Tải lại hẳn trang chủ để xóa sạch state, tránh guard của trang hiện tại
    // (PrivateRoute/AdminRoute) chuyển hướng sang /auth?from=...
    window.location.replace('/');
  };

  const menuItems = [
    { to: '/profile', label: 'Tài khoản' },
    { to: '/orders', label: 'Đơn hàng' },
  ];
  if (user?.role === 'admin') {
    menuItems.push({ to: '/admin', label: 'Dashboard' });
  }

  return (
    <div ref={menuRef} className="relative hidden sm:block">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative transition-colors duration-300 ${iconColor} ${hoverColor} p-1 flex items-center text-[11px] font-normal uppercase tracking-normal`}
      >
        <span className="hidden lg:inline">ACCOUNT</span>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="lg:hidden">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-4 w-48 bg-white border border-gray-100 rounded-lg overflow-hidden shadow-2xl z-50"
          >
            {/* Profile summary */}
            <div className="px-4 py-4 border-b border-gray-100 bg-gray-50">
              <p className="text-[11px] font-bold text-black uppercase tracking-normal">{user?.name}</p>
              <p className="text-[10px] text-black truncate mt-1">{user?.email}</p>
            </div>

            {/* Menu items */}
            <div className="py-2">
              {menuItems.map((item) => (
                <Link
                  key={item.to}
                  href={item.to}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center px-4 py-2 text-[11px] font-bold text-black uppercase tracking-normal hover:text-black hover:bg-gray-50 transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="border-t border-gray-100 py-2">
              <button
                onClick={handleLogout}
                className="flex items-center w-full px-4 py-2 text-[11px] font-bold text-red-500 uppercase tracking-normal hover:bg-red-50 transition-colors"
              >
                Đăng xuất
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default UserMenu;
