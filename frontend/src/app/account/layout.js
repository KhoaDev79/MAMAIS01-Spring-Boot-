import RequireAuth from '@/components/RequireAuth';
import AccountShell from '@/components/account/AccountShell';

export const metadata = {
  title: 'Tài khoản — MAMAIS01',
};

export default function AccountLayout({ children }) {
  return (
    <RequireAuth>
      <AccountShell>{children}</AccountShell>
    </RequireAuth>
  );
}
