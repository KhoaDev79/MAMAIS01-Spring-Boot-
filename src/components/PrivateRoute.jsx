"use client";

import { usePathname, useSearchParams } from 'next/navigation';;
import useAuthStore from '@/store/useAuthStore';

const PrivateRoute = ({ children }) => {
  const token = useAuthStore((s) => s.token);
  const location = usePathname();
  return token ? children : <Navigate to="/auth" state={{ from: location.pathname }} replace />;
};

export default PrivateRoute;
