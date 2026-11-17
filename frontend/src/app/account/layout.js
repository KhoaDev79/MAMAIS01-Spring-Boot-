import { pageTitle } from '@/i18n/server';
import RequireAuth from '@/components/RequireAuth';
import AccountShell from '@/components/account/AccountShell';

export const generateMetadata = pageTitle('meta.account');

export default function AccountLayout({ children }) {
  return (
    <RequireAuth>
      <AccountShell>{children}</AccountShell>
    </RequireAuth>
  );
}
