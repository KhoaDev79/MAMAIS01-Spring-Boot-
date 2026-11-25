"use client";
import Link from 'next/link';
import { useSiteImages } from '@/lib/siteImages';
import { menuTone, menuPanelClass, MENU_IMAGE_HEIGHT } from './menuTone';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';

const LINKS = [
  { href: '/shop', key: 'shopMenu.allClothing' },
  { href: '/shop?sort=createdAt&order=desc', key: 'shopMenu.newArrivals' },
  { href: '/shop?category=TEE', key: 'categories.TEE' },
  { href: '/shop?category=SHIRT', key: 'categories.SHIRT' },
  { href: '/shop?category=HOODIE', key: 'categories.HOODIE' },
  { href: '/shop?category=JACKET', key: 'categories.JACKET' },
  { href: '/shop?category=PANT', key: 'categories.PANT' },
  { href: '/shop?category=SHORT', key: 'categories.SHORT' },
  { href: '/shop?category=ACCESSORIES', key: 'categories.ACCESSORIES' },
];

/** Menu SHOP (máy tính): cùng kiểu với menu COLLECTIONS — trái: loại sản phẩm · phải: 3 ảnh, tên nằm trên ảnh. */
export default function ShopMenu({ open, glass = false, onClose }) {
  const img = useSiteImages(); // ảnh do admin thay ở Product Grid
  const tone = menuTone(glass);
  const { t } = useT();
  const cards = [
    { href: '/shop?gender=nam', label: t('shopMenu.menswear'), src: img('menu.men') },
    { href: '/shop?gender=nu', label: t('shopMenu.womenswear'), src: img('menu.women') },
    { href: '/shop?category=ACCESSORIES', label: t('categories.ACCESSORIES'), src: img('menu.accessories') },
  ];

  return (
    <div aria-hidden={!open} className={menuPanelClass(open, tone)}>
      <div className="h-full px-12 pt-14 pb-6 flex justify-between gap-12">
        <nav aria-label={t('shopMenu.aria')} className="flex flex-col gap-2.5 min-w-0">
          {LINKS.map((l) => (
            <Link key={l.key} href={l.href} tabIndex={open ? 0 : -1} onClick={onClose}
              className={`w-fit text-[12px] sm:text-[13px] uppercase tracking-normal transition-colors ${tone.off}`}>
              {t(l.key)}
            </Link>
          ))}
        </nav>

        <div className="flex gap-5 shrink-0">
          {cards.map((c) => (
            <Link key={c.label} href={c.href} tabIndex={-1} onClick={onClose}
              className="group/col relative block aspect-[3/4] overflow-hidden bg-white/10" style={{ height: MENU_IMAGE_HEIGHT }}>
              <SiteImage src={c.src} alt={c.label} fill sizes="320px"
                className="object-cover transition-transform duration-700 group-hover/col:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
              <p className="absolute bottom-6 inset-x-0 px-3 text-center text-[12px] sm:text-[13px] uppercase tracking-normal text-white">{c.label}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
