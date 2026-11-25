"use client";
import { useState } from 'react';
import Link from 'next/link';
import { useCollections, collectionHref } from '@/lib/collections';
import { menuTone, menuPanelClass, MENU_IMAGE_HEIGHT } from './menuTone';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';

const MAX_NAMES = 8; // vừa 1 cột trong khung nửa màn hình

/**
 * Menu COLLECTIONS (máy tính). Trái: tên các bộ sưu tập · Phải: 2 ảnh lớn — rê chuột vào tên nào thì ảnh đầu đổi theo.
 * `glass`: thanh menu đang nằm trên ảnh / video đầu trang → nền mờ trong suốt, chữ trắng;
 * ngược lại (nền trắng) → nền trắng chữ đen như menu SHOP / SEARCH.
 */
export default function CollectionsMenu({ open, glass = false, onClose }) {
  const collections = useCollections();
  const [active, setActive] = useState(0);
  const first = collections[active] || collections[0];
  const second = collections.length > 1 ? collections[(collections.indexOf(first) + 1) % collections.length] : null;
  const tone = menuTone(glass);
  const { t } = useT();

  return (
    <div aria-hidden={!open} className={menuPanelClass(open, tone)}>
      {/* Chiếm nửa trên màn hình (nửa dưới vẫn thấy trang / video) */}
      <div className="h-full px-12 pt-14 pb-6 flex justify-between gap-12">
        {/* Trái: tối đa 8 bộ sưu tập (1 cột), còn lại xem ở "View all collections" */}
        <nav aria-label={t('collectionsMenu.aria')} className="min-w-0">
          <div className="flex flex-col gap-2.5">
          {collections.slice(0, MAX_NAMES).map((c, i) => (
            <Link
              key={c._id}
              href={collectionHref(c)}
              tabIndex={open ? 0 : -1}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={onClose}
              className={`w-fit text-[12px] sm:text-[13px] uppercase tracking-normal transition-colors ${
                c === first ? `${tone.on} underline underline-offset-4` : tone.off
              }`}
            >
              {c.title}
            </Link>
          ))}
          </div>
          <Link href="/collections" tabIndex={open ? 0 : -1} onClick={onClose}
            className={`mt-6 block w-fit text-[11px] uppercase tracking-normal ${tone.muted} transition-colors`}>
            {t('collectionsMenu.viewAll')}
          </Link>
        </nav>

        {/* Phải: 2 ảnh dọc 3:4, tên nằm trên ảnh (như menu SHOP) — cao = khung menu trừ lề trên/dưới (56 + 24) */}
        <div className="flex gap-5 shrink-0">
          {[first, second].filter(Boolean).map((c, idx) => (
            <Link key={`${idx}-${c._id}`} href={collectionHref(c)} tabIndex={-1} onClick={onClose}
              className="group/col relative block aspect-[3/4] overflow-hidden bg-white/10"
              style={{ height: MENU_IMAGE_HEIGHT }}>
              <SiteImage src={c.imageUrl} alt={c.title} fill sizes="320px"
                className="object-cover transition-transform duration-700 group-hover/col:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
              <p className="absolute bottom-6 inset-x-0 px-3 text-center text-[12px] sm:text-[13px] uppercase tracking-normal text-white">{c.title}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
