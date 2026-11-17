import { pageTitle } from '@/i18n/server';
import RequireAuth from '@/components/RequireAuth';
import WishlistPage from '@/components/pages/WishlistPage';

export const generateMetadata = pageTitle('meta.wishlist');

export default function Page() {
  return (
    <RequireAuth>
      <WishlistPage />
    </RequireAuth>
  );
}
