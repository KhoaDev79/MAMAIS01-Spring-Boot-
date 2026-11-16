"use client";
import Link from 'next/link';
import { useSiteImages } from '@/lib/siteImages';
import { menuTone, menuPanelClass, MENU_IMAGE_HEIGHT } from './menuTone';

const LINKS = [
  { href: '/shop', label: 'All clothing' },
  { href: '/shop', label: 'New arrivals' },
  { href: '/shop?category=TEE', label: 'Tee' },
  { href: '/shop?category=SHIRT', label: 'Shirt' },
  { href: '/shop?category=HOODIE', label: 'Hoodie' },
  { href: '/shop?category=JACKET', label: 'Jacket' },
  { href: '/shop?category=PANT', label: 'Pant' },
  { href: '/shop?category=SHORT', label: 'Short' },
  { href: '/shop?category=ACCESSORIES', label: 'Accessories' },
];

/** Menu SHOP (máy tính): cùng kiểu với menu COLLECTIONS — trái: loại sản phẩm · phải: 3 ảnh, tên nằm trên ảnh. */
export default function ShopMenu({ open, glass = false, onClose }) {
  const img = useSiteImages(); // ảnh do admin thay ở trang "Hình ảnh website"
  const tone = menuTone(glass);
  const cards = [
    { href: '/shop?gender=nam', label: 'Menswear', src: img('menu.men') },
    { href: '/shop?gender=nu', label: 'Womenswear', src: img('menu.women') },
    { href: '/shop?category=ACCESSORIES', label: 'Accessories', src: img('menu.accessories') },
  ];

  return (
    <div aria-hidden={!open} className={menuPanelClass(open, tone)}>
      <div className="h-full px-12 pt-14 pb-6 flex justify-between gap-12">
        <nav aria-label="Loại sản phẩm" className="flex flex-col gap-2.5 min-w-0">
          {LINKS.map((l) => (
            <Link key={l.label} href={l.href} tabIndex={open ? 0 : -1} onClick={onClose}
              className={`w-fit text-[13px] uppercase tracking-normal transition-colors ${tone.off}`}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex gap-5 shrink-0">
          {cards.map((c) => (
            <Link key={c.label} href={c.href} tabIndex={-1} onClick={onClose}
              className="group/col relative block aspect-[3/4] overflow-hidden bg-white/10" style={{ height: MENU_IMAGE_HEIGHT }}>
              <img src={c.src} alt={c.label}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover/col:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
              <p className="absolute bottom-6 inset-x-0 px-3 text-center text-[13px] uppercase tracking-normal text-white">{c.label}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
