import { redirect } from 'next/navigation';

/** Link cũ — chuyển sang trang tài khoản mới. */
export default function Page() {
  redirect('/account/profile');
}
