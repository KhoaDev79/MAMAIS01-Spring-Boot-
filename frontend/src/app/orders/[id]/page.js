import RequireAuth from '@/components/RequireAuth';
import OrderDetailPage from '@/components/pages/OrderDetailPage';

export const metadata = {
  title: 'MAMAIS01 - Chi tiết đơn hàng',
};

export default function Page() {
  return (
    <RequireAuth>
      <OrderDetailPage />
    </RequireAuth>
  );
}
