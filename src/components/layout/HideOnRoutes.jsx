"use client";
import { usePathname } from 'next/navigation';

// Ẩn các thành phần của storefront (header, footer, giỏ hàng, chat...) ở các route chỉ định
const HideOnRoutes = ({ paths, children }) => {
  const pathname = usePathname();
  if (paths.some((p) => pathname === p || pathname?.startsWith(`${p}/`))) return null;
  return children;
};

export default HideOnRoutes;
