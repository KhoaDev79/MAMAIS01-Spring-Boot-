"use client";
import { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Store, User, LogOut } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import useClickOutside from '@/hooks/useClickOutside';

const AdminHeader = ({ title }) => {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const today = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  });

  useClickOutside(menuRef, () => setIsOpen(false));

  // Đóng menu bằng phím Esc
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === 'Escape' && setIsOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const handleLogout = () => {
    setIsOpen(false);
    logout();
    window.location.replace('/');
  };

  const itemClass =
    'flex items-center gap-3 w-full px-4 py-2.5 text-[11px] font-medium uppercase tracking-normal transition-colors';

  return (
    <header
      className="h-24 bg-white px-8 flex items-center justify-between sticky top-0 z-20"
      style={{ borderBottom: '1px solid #E5E5E5' }}
    >
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#111]">{title}</h1>
        <p className="text-xs text-[#6B6B6B] mt-0.5">{today}</p>
      </div>

      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          className="flex items-center gap-3 pl-3 pr-2 py-1.5 -mr-2 rounded-full hover:bg-[#F5F5F5] transition-colors"
        >
          <div className="text-right hidden sm:block">
            <p className="text-xs font-medium text-[#111]">{user?.name}</p>
            <p className="text-[10px] tracking-normal text-[#6B6B6B] uppercase">Administrator</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-[#111] flex items-center justify-center text-white text-xs font-semibold">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>
          <ChevronDown
            size={14}
            strokeWidth={1.5}
            className={`text-[#6B6B6B] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-full mt-2 w-60 bg-white border border-[#E5E5E5] shadow-xl z-50 origin-top-right"
            >
              <div className="px-4 py-4 border-b border-[#E5E5E5] bg-[#FAFAFA]">
                <p className="text-xs font-semibold text-[#111] truncate">{user?.name}</p>
                <p className="text-[11px] text-[#6B6B6B] truncate mt-0.5">{user?.email}</p>
              </div>

              <div className="py-2">
                <Link
                  href="/profile"
                  role="menuitem"
                  onClick={() => setIsOpen(false)}
                  className={`${itemClass} text-[#111] hover:bg-[#F5F5F5]`}
                >
                  <User size={14} strokeWidth={1.5} /> Tài khoản
                </Link>
                <Link
                  href="/"
                  role="menuitem"
                  onClick={() => setIsOpen(false)}
                  className={`${itemClass} text-[#111] hover:bg-[#F5F5F5]`}
                >
                  <Store size={14} strokeWidth={1.5} /> Về cửa hàng
                </Link>
              </div>

              <div className="py-2 border-t border-[#E5E5E5]">
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className={`${itemClass} text-red-500 hover:bg-red-50`}
                >
                  <LogOut size={14} strokeWidth={1.5} /> Đăng xuất
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};

export default AdminHeader;
