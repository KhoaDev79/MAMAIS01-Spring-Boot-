"use client";
import Link from 'next/link';
import useAuthStore from '@/store/useAuthStore';
import { useT } from '@/i18n/LanguageProvider';

/**
 * Nút ACCOUNT trên header (đã đăng nhập). Không còn menu thả xuống:
 * - Admin → vào thẳng Dashboard (/admin).
 * - Khách → vào thẳng trang tài khoản (/account); đăng xuất nằm trong trang tài khoản.
 */
const UserMenu = ({ iconColor, hoverColor, className = '' }) => {
  const { t } = useT();
  const isAdmin = useAuthStore((s) => s.user?.role === 'admin');
  const href = isAdmin ? '/admin' : '/account';

  return (
    <Link
      href={href}
      aria-label={isAdmin ? t('nav.dashboardAria') : t('nav.accountAria')}
      className={`relative transition-colors duration-300 ${iconColor} ${hoverColor} p-1 items-center text-[11px] font-normal uppercase tracking-normal ${className || 'flex'}`}
    >
      <span>{t('nav.account')}</span>
    </Link>
  );
};

export default UserMenu;
