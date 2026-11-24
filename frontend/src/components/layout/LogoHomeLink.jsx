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
        <Logo variant="dark" size="md" />
      </Link>
    </div>
  );
}
