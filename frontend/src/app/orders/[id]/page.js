import { redirect } from 'next/navigation';

/** Link cũ (kể cả trong email đã gửi) — chuyển sang chi tiết đơn trong trang tài khoản. */
export default async function Page({ params }) {
  const { id } = await params;
  redirect(`/account/orders/${encodeURIComponent(id)}`);
}
