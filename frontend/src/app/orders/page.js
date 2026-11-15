import { redirect } from 'next/navigation';

/** Link cũ — chuyển sang Lịch sử đơn hàng trong trang tài khoản. */
export default function Page() {
  redirect('/account/orders');
}
