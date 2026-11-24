import { redirect } from 'next/navigation';

// Trang "Hình ảnh website" đã gộp vào Admin → Product Grid (link cũ / bookmark vẫn dùng được)
export default function Page() {
  redirect('/admin/product-grid');
}
