import { redirect } from 'next/navigation';

/** Trang About đã bỏ — link cũ chuyển sang trang Bộ sưu tập. */
export default function Page() {
  redirect('/collections');
}
