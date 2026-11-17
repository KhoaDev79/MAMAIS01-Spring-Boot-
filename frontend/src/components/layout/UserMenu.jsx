"use client";
import Link from 'next/link';
import useAuthStore from '@/store/useAuthStore';
import { useT } from '@/i18n/LanguageProvider';

/**
 * Nút ACCOUNT trên header (đã đăng nhập). Không còn menu thả xuống:
 * - Admin → vào thẳng Dashboard (/admin).
 * - Khách → vào thẳng trang tài khoản (/account); đăng xuất nằm trong trang tài khoản.
 */
const UserMenu = ({ iconColor, hoverColor }) => {
  const { t } = useT();
  const isAdmin = useAuthStore((s) => s.user?.role === 'admin');
  const href = isAdmin ? '/admin' : '/account';

  return (
    <Link
      href={href}
      aria-label={isAdmin ? t('nav.dashboardAria') : t('nav.accountAria')}
      className={`relative hidden sm:flex transition-colors duration-300 ${iconColor} ${hoverColor} p-1 items-center text-[11px] font-normal uppercase tracking-normal`}
    >
      <span className="hidden lg:inline">{t('nav.account')}</span>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="lg:hidden">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </svg>
    </Link>
  );
};

export default UserMenu;
