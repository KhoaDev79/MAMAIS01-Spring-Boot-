import OrderDetailPage from '@/components/pages/OrderDetailPage';
import PrivateRoute from '@/components/PrivateRoute';

export const metadata = {
  title: 'MAMAIS01 - Chi tiết đơn hàng',
};

export default function Page() {
  return (
    <PrivateRoute>
      <OrderDetailPage />
    </PrivateRoute>
  );
}
