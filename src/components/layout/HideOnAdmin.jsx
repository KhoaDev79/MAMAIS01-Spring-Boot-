"use client";
import { usePathname } from 'next/navigation';

// Ẩn các thành phần của storefront (header, footer, giỏ hàng, chat...) trong trang admin
const HideOnAdmin = ({ children }) => {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;
  return children;
};

export default HideOnAdmin;
