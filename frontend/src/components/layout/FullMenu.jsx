"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import Logo from '@/components/ui/Logo';
import { display } from '@/components/home/fonts';
import { useSiteImages } from '@/lib/siteImages';
import { useCollections, collectionHref } from '@/lib/collections';
import useCart from '@/hooks/useCart';
import useAuthStore from '@/store/useAuthStore';
import { useHasMounted } from '@/hooks/useHasMounted';

const CATEGORIES = [
  { href: '/shop?category=TEE', label: 'Tee' },
  { href: '/shop?category=SHIRT', label: 'Shirt' },
  { href: '/shop?category=HOODIE', label: 'Hoodie' },
  { href: '/shop?category=JACKET', label: 'Jacket' },
  { href: '/shop?category=PANT', label: 'Pant' },
  { href: '/shop?category=SHORT', label: 'Short' },
  { href: '/shop?category=ACCESSORIES', label: 'Accessories' },
];
const SIDE = 'text-[12px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] hover:opacity-60 transition-opacity';
const LINK = 'lg:whitespace-nowrap text-[12px] sm:text-[13px] uppercase tracking-[0.03em] text-[#111] hover:underline underline-offset-4 decoration-1';

/**
 * Menu toàn màn hình nền trắng (kiểu tạp chí): X đóng · logo lớn · TÌM KIẾM. Trái: mục chính (SHOP / COLLECTIONS /
 * TÀI KHOẢN, chữ có chân) · giữa: các nhóm |01| |02| và link của mục đang chọn · phải: ảnh nhỏ + GIỎ / ĐĂNG NHẬP /
 * TRỢ GIÚP. Đóng: X, phím Esc, hoặc chọn 1 link. Dữ liệu: danh mục Shop, bộ sưu tập (admin), tài khoản.
 */
export default function FullMenu({ open, onClose, onSearch }) {
  const img = useSiteImages();
  const router = useRouter();
  const collections = useCollections();
  const mounted = useHasMounted();
  const { totalQty, toggleCart } = useCart();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const signedIn = mounted && Boolean(token);
  const [active, setActive] = useState('shop');

  useEffect(() => {
    if (!open) return undefined;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { html.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  const SECTIONS = {
    shop: {
      label: 'Shop',
      groups: [
        { num: '01', title: 'Mới', links: [
          { href: '/shop?sort=createdAt&order=desc', label: 'Hàng mới về' },
          { href: '/the-new', label: 'The New' },
          { href: '/shop', label: 'Tất cả sản phẩm' },
        ] },
        { num: '02', title: 'Danh mục', links: CATEGORIES },
      ],
      cards: [
        { href: '/shop?gender=nam', label: 'Menswear', src: img('menu.men') },
        { href: '/shop?gender=nu', label: 'Womenswear', src: img('menu.women') },
        { href: '/shop?category=ACCESSORIES', label: 'Accessories', src: img('menu.accessories') },
      ],
    },
    collections: {
      label: 'Collections',
      groups: [
        { num: '01', title: 'Bộ sưu tập', links: [
          ...collections.map((c) => ({ href: collectionHref(c), label: c.title })),
          { href: '/collections', label: 'Xem tất cả' },
        ] },
      ],
      cards: collections.slice(0, 3).map((c) => ({ href: collectionHref(c), label: c.title, src: c.imageUrl })),
    },
    account: {
      label: 'Tài khoản',
      groups: signedIn
        ? [
          { num: '01', title: 'Của tôi', links: user?.role === 'admin'
            ? [{ href: '/admin', label: 'Trang quản trị' }]
            : [
              { href: '/account/orders', label: 'Lịch sử đơn hàng' },
              { href: '/account/membership', label: 'Khách hàng thân thiết' },
              { href: '/account/profile', label: 'Thông tin tài khoản' },
              { href: '/account/addresses', label: 'Địa chỉ đã lưu' },
              { href: '/account/security', label: 'Đổi mật khẩu' },
            ] },
          { num: '02', title: 'Phiên', links: [{ action: 'logout', label: 'Đăng xuất' }] },
        ]
        : [
          { num: '01', title: 'Đăng nhập', links: [{ href: '/auth', label: 'Đăng nhập hoặc đăng ký' }] },
          { num: '02', title: 'Hỗ trợ', links: [{ href: '/help', label: 'Trợ giúp' }, { href: '/contact', label: 'Liên hệ' }] },
        ],
      cards: [],
    },
  };
  const current = SECTIONS[active];

  const side = (layout) => (
    <nav aria-label="Giỏ hàng và tài khoản" className={`flex flex-col ${layout}`}>
      <button type="button" onClick={() => { onClose(); toggleCart(); }} className={`${SIDE} flex items-center gap-2`}>
        Giỏ
        <span className="inline-flex min-w-[22px] h-[17px] items-center justify-center border border-t-0 border-[#111] px-1 text-[11px] leading-none tabular-nums">
          {mounted ? totalQty : 0}
        </span>
      </button>
      {signedIn
        ? <Link href={user?.role === 'admin' ? '/admin' : '/account'} onClick={onClose} className={SIDE}>{user?.role === 'admin' ? 'Quản trị' : 'Tài khoản'}</Link>
        : <Link href="/auth" onClick={onClose} className={SIDE}>Đăng nhập</Link>}
      <Link href="/help" onClick={onClose} className={SIDE}>Trợ giúp</Link>
    </nav>
  );

  // ảnh của mục đang chọn: lưới 3 cột bằng nhau dưới các mục chính, rộng theo cột → không tràn sang chữ
  const cards = current.cards.map((c) => (
                        <Link key={c.href + c.label} href={c.href} onClick={onClose} className="group/card min-w-0">
                          <span className="block aspect-[3/4] overflow-hidden bg-[#EDEDED]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={c.src} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover/card:scale-105" />
                          </span>
                          <span className="mt-2 block truncate text-[10px] sm:text-[11px] uppercase tracking-[0.04em] text-[#111]">{c.label}</span>
                        </Link>
                      ));

  const onLink = (l) => {
    if (l.action === 'logout') { logout(); router.push('/'); }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="full-menu" role="dialog" aria-modal="true" aria-label="Menu"
          className="fixed inset-0 z-[60] bg-white overflow-y-auto"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          <div className="relative min-h-full px-4 sm:px-6 lg:px-12 pt-4 pb-16">
            {/* hàng trên: X · TÌM KIẾM */}
            <div className="flex items-start justify-between">
              <button type="button" onClick={onClose} aria-label="Đóng menu" className="relative h-12 w-12 sm:h-[72px] sm:w-[72px] -ml-1 text-[#111] hover:opacity-60 transition-opacity">
                <span className="absolute left-0 top-1/2 h-px w-full bg-current rotate-45" />
                <span className="absolute left-0 top-1/2 h-px w-full bg-current -rotate-45" />
              </button>
              <button type="button" onClick={onSearch}
                className="w-40 sm:w-52 border-b border-[#111] pb-2 text-right text-[12px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] hover:opacity-60 transition-opacity">
                Tìm kiếm
              </button>
            </div>

            {/* GIỎ / ĐĂNG NHẬP / TRỢ GIÚP — máy tính: góc phải */}
            <div className="hidden lg:block absolute right-12 top-[26vh]">{side('items-end gap-4')}</div>

            <div className="lg:pl-[15%] lg:pr-[14%] lg:-mt-6">
              <Link href="/" onClick={onClose} aria-label="Về trang chủ MAMAIS01" className="inline-block mt-6 lg:mt-0">
                <Logo variant="dark" size="hero" />
              </Link>

              <div className="mt-10 lg:mt-24 grid gap-10 lg:grid-cols-[minmax(200px,0.9fr)_minmax(0,2fr)] xl:grid-cols-[minmax(380px,1fr)_minmax(0,1.6fr)] lg:gap-x-16">
                {/* mục chính */}
                <div>
                <ul className="flex flex-wrap gap-x-6 gap-y-2 lg:flex-col lg:gap-1">
                  {Object.entries(SECTIONS).map(([key, sec]) => (
                    <li key={key} className="relative">
                      {active === key && <span aria-hidden className="absolute -left-5 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-[#111] hidden lg:block" />}
                      <button type="button" onMouseEnter={() => setActive(key)} onFocus={() => setActive(key)} onClick={() => setActive(key)}
                        aria-pressed={active === key}
                        className={`${display.className} uppercase leading-[1.15] text-[26px] sm:text-[34px] lg:text-[40px] transition-colors
                          ${active === key ? 'text-[#111] underline lg:no-underline underline-offset-8 decoration-1' : 'text-[#111]/45 hover:text-[#111]'}`}>
                        {sec.label}
                      </button>
                    </li>
                  ))}
                </ul>
                  {current.cards.length > 0 && <div className="hidden lg:grid mt-14 w-full max-w-[460px] grid-cols-3 gap-3 xl:gap-4">{cards}</div>}
                </div>

                {/* nhóm link + ảnh của mục đang chọn */}
                <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
                  className="lg:pt-3">
                  <div className="flex flex-col gap-10">
                    {current.groups.map((g) => (
                      <div key={g.num} className="grid grid-cols-[110px_minmax(0,1fr)] sm:grid-cols-[150px_minmax(200px,1fr)] xl:grid-cols-[130px_minmax(200px,1fr)] gap-x-6">
                        <p className="text-[12px] sm:text-[13px] uppercase tracking-[0.03em] text-[#111]">
                          <span className="font-light">|{g.num}|</span>&nbsp; {g.title}
                        </p>
                        <ul className="flex flex-col gap-4">
                          {g.links.map((l) => (
                            <li key={l.label}>
                              {l.href
                                ? <Link href={l.href} onClick={() => onLink(l)} className={LINK}>{l.label}</Link>
                                : <button type="button" onClick={() => onLink(l)} className={LINK}>{l.label}</button>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </div>
            </div>

            {/* điện thoại: cuối menu */}
            <div className="lg:hidden mt-14 pt-8 border-t border-[#E5E5E5]">{side('items-start gap-3')}</div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
