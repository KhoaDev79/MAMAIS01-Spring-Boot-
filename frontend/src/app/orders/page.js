import RequireAuth from '@/components/RequireAuth';
import OrdersPage from '@/components/pages/OrdersPage';

export const metadata = {
  title: 'MAMAIS01 - Đơn hàng của tôi',
};

export default function Page() {
  return (
    <RequireAuth>
      <OrdersPage />
    </RequireAuth>
  );
}
