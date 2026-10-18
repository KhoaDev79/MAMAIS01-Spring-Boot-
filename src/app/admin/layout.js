import AdminSidebar from '@/components/admin/components/AdminSidebar';
import AdminRoute from '@/components/AdminRoute';

export const metadata = {
  title: 'MAMAIS01',
};

export default function AdminLayout({ children }) {
  return (
    <AdminRoute>
      <div className="flex min-h-screen bg-white pt-[52px] sm:pt-[60px]">
        <AdminSidebar />
        <main className="flex-1">
          {children}
        </main>
      </div>
    </AdminRoute>
  );
}
