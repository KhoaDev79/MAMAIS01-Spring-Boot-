import OrdersPage from '@/components/pages/OrdersPage';
import PrivateRoute from '@/components/PrivateRoute';

export const metadata = {
  title: 'MAMAIS01 - Đơn hàng của tôi',
};

export default function Page() {
  return (
    <PrivateRoute>
      <OrdersPage />
    </PrivateRoute>
  );
}
