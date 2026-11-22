import AdminSidebar from '@/components/admin/components/AdminSidebar';
import RequireAdmin from '@/components/admin/components/RequireAdmin';

export const metadata = {
  title: 'MAMAÉ Atelier Admin',
};

/** Trang quản trị: không có thanh điều hướng / footer của cửa hàng — chỉ thanh menu admin + nội dung. */
export default function AdminLayout({ children }) {
  return (
    <RequireAdmin>
      <div className="flex min-h-screen bg-white">
        <AdminSidebar />
        <main className="flex-1 min-w-0">
          {children}
        </main>
      </div>
    </RequireAdmin>
  );
}
