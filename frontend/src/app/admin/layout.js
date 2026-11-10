import AdminSidebar from '@/components/admin/components/AdminSidebar';

export const metadata = {
  title: 'MAMAIS01',
};

export default function AdminLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-white pt-[52px] sm:pt-[60px]">
      <AdminSidebar />
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
