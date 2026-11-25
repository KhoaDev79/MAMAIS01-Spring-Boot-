"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import { AccountProvider } from './AccountContext';
import MembershipCard from './MembershipCard';
import Sheet, { SheetButton } from './Sheet';
import { ACCOUNT_MENU } from './accountConfig';

/** Nút + hộp xác nhận đăng xuất (dùng ở menu và trang Thông tin tài khoản). */
export function LogoutButton({ variant = 'menu' }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();
  const close = useCallback(() => setOpen(false), []);

  const confirm = () => {
    setOpen(false);
    logout();
    router.push('/');
  };

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full flex items-center gap-3 px-4 min-h-[48px] rounded-xl text-[12px] sm:text-sm text-[#6B6B6B] hover:bg-[#F5F5F5] hover:text-[#111] transition-colors"
        >
          <LogOut size={18} strokeWidth={1.5} />
          {t('account.logout')}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full h-12 rounded-xl bg-[#F0F0F0] text-[12px] sm:text-sm font-semibold text-[#111] hover:bg-[#E5E5E5] transition-colors"
        >
          {t('account.logout')}
        </button>
      )}
      <Sheet
        open={open}
        onClose={close}
        title={t('account.logout')}
        description={t('account.logoutConfirm')}
        footer={<>
          <SheetButton variant="secondary" onClick={close}>{t('account.cancel')}</SheetButton>
          <SheetButton onClick={confirm}>{t('account.logout')}</SheetButton>
        </>}
      />
    </>
  );
}

function AccountNav() {
  const pathname = usePathname();
  const { t } = useT();
  return (
    <nav aria-label={t('account.nav')} className="rounded-2xl bg-white border border-[#EDEDED] p-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <ul className="space-y-0.5">
        {ACCOUNT_MENU.map(({ key, href, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`group flex items-center gap-3 px-4 min-h-[48px] rounded-xl text-[12px] sm:text-sm transition-colors ${
                  active ? 'bg-[#F5F5F5] text-[#111] font-semibold' : 'text-[#333] hover:bg-[#FAFAFA] hover:text-[#111]'
                }`}
              >
                <Icon size={18} strokeWidth={1.5} className={active ? 'text-[#111]' : 'text-[#6B6B6B] group-hover:text-[#111]'} />
                <span className="flex-1">{t(`account.menu.${key}`)}</span>
                <ChevronRight size={16} strokeWidth={1.5} className="text-[#BDBDBD]" />
              </Link>
            </li>
          );
        })}
        <li className="pt-1 mt-1 border-t border-[#F0F0F0]">
          <LogoutButton />
        </li>
      </ul>
    </nav>
  );
}

/**
 * Khung trang tài khoản (spec mục 3).
 * - Máy tính (≥ 1024px): 2 cột — trái 360px (thẻ thành viên + menu, dính khi cuộn), phải là nội dung.
 * - Điện thoại: `/account` hiện thẻ + menu; trang con hiện nút "← Tài khoản" ở trên, ẩn cột trái.
 */
export default function AccountShell({ children }) {
  const pathname = usePathname();
  const isRoot = pathname === '/account';
  const { t } = useT();

  // Mở trang tài khoản → tải hồ sơ đầy đủ mới nhất (địa chỉ, SĐT… có thể đã đổi ở thiết bị khác)
  useEffect(() => {
    if (useAuthStore.getState().token) useAuthStore.getState().loadProfile();
  }, []);

  return (
    <AccountProvider>
      <div className="min-h-screen bg-white pt-20 sm:pt-28 pb-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="lg:grid lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)] lg:gap-8 items-start">
            <aside className={`${isRoot ? 'block' : 'hidden lg:block'} lg:sticky lg:top-24 space-y-4`}>
              <MembershipCard />
              <AccountNav />
            </aside>

            <section className={`${isRoot ? 'hidden lg:block' : 'block'} min-w-0 max-w-[860px]`}>
              {!isRoot && (
                <Link
                  href="/account"
                  className="lg:hidden -ml-2 mb-3 inline-flex items-center gap-1 h-11 px-2 text-[12px] sm:text-sm text-[#6B6B6B] hover:text-[#111]"
                >
                  <ChevronLeft size={18} strokeWidth={1.5} />
                  {t('account.back')}
                </Link>
              )}
              {children}
            </section>
          </div>
        </div>
      </div>
    </AccountProvider>
  );
}

/** Tiêu đề + mô tả của từng trang con, dùng thống nhất. */
export function SectionHeader({ title, description, action }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-[14px] sm:text-xl font-semibold tracking-tight text-[#111]">{title}</h2>
        {description && <p className="mt-1 text-[12px] sm:text-[13px] text-[#6B6B6B]">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Thẻ trắng bo 16px của trang tài khoản. */
export function Card({ className = '', children, ...props }) {
  return (
    <div className={`rounded-2xl bg-white border border-[#EDEDED] shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${className}`} {...props}>
      {children}
    </div>
  );
}
