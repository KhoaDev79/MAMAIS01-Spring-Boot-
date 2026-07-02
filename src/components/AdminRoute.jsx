"use client";
;
import useAuthStore from '@/store/useAuthStore';

const AdminRoute = ({ children }) => {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);

  if (!token) return <Navigate to="/auth" replace />;
  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  return children;
};

export default AdminRoute;
