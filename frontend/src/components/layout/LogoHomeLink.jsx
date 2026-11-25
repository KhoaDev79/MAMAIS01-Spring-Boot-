import Link from 'next/link';
import Logo from '@/components/ui/Logo';

/**
 * Logo nhỏ ở góc trên bên trái, bấm để về trang chủ — dùng cho các trang không có thanh menu / footer
 * (Liên hệ, Quyền riêng tư; xem NO_CHROME ở SiteChrome).
 */
export default function LogoHomeLink({ className = '' }) {
  return (
    <div className={`pt-6 sm:pt-8 ${className}`}>
      <Link href="/" aria-label="MAMAÉ Atelier — Trang chủ" className="inline-flex hover:opacity-60 transition-opacity">
        {/* điện thoại: logo lớn hơn 1 nấc; từ sm giữ cỡ "md" như cũ (text-xl md:text-2xl) */}
        <Logo variant="dark" size="inherit" className="text-[24px] sm:text-xl md:text-2xl" />
      </Link>
    </div>
  );
}
