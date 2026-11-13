import RequireAuth from '@/components/RequireAuth';
import WishlistPage from '@/components/pages/WishlistPage';

export const metadata = {
  title: 'MAMAIS01 - Yêu thích',
};

export default function Page() {
  return (
    <RequireAuth>
      <WishlistPage />
    </RequireAuth>
  );
}
