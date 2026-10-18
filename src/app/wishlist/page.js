import WishlistPage from '@/components/pages/WishlistPage';
import PrivateRoute from '@/components/PrivateRoute';

export const metadata = {
  title: 'MAMAIS01 - Yêu thích',
};

export default function Page() {
  return (
    <PrivateRoute>
      <WishlistPage />
    </PrivateRoute>
  );
}
