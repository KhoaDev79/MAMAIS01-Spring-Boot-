"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getPromotionAPI } from '@/api/promotionApi';
import { promotionHref } from '@/lib/promotions';
import { calcDiscount } from '@/utils/formatCurrency';
import { menuTone, menuPanelClass, MENU_IMAGE_HEIGHT } from './menuTone';
import SiteImage from '@/components/ui/SiteImage';

/** Mức giảm thực có của từng chương trình (slug → [60, 50, …]) — tải 1 lần khi menu mở lần đầu, dùng lại cho cả phiên. */
const levelsCache = new Map();
const loadLevels = (slug) => {
  if (!levelsCache.has(slug)) {
    levelsCache.set(slug, getPromotionAPI(slug)
      .then(({ data }) => [...new Set((data?.products || []).map((p) => calcDiscount(p.price, p.originalPrice)).filter((n) => n > 0))]
        .sort((a, b) => a - b))
      .catch(() => { levelsCache.delete(slug); return []; }));
  }
  return levelsCache.get(slug);
};

/**
 * Menu chương trình khuyến mãi (máy tính) — cùng kiểu với menu SHOP / COLLECTIONS.
 * Trái: mỗi chương trình 1 cột — tên chương trình (dẫn tới trang chương trình) + các mức giảm thực có
 * (bấm → trang chương trình đã lọc sẵn mức đó). Phải: ảnh banner (chỉ khi menu có 1 chương trình).
 */
export default function PromoMenu({ open, glass = false, promotions = [], onClose }) {
  const tone = menuTone(glass);
  const [levels, setLevels] = useState({});
  const slugs = promotions.map((p) => p.slug).join(',');

  useEffect(() => {
    if (!open || !slugs) return undefined;
    let ignore = false;
    slugs.split(',').forEach((slug) => loadLevels(slug).then((l) => {
      if (!ignore) setLevels((prev) => (prev[slug] === l ? prev : { ...prev, [slug]: l }));
    }));
    return () => { ignore = true; };
  }, [open, slugs]);

  const banner = promotions.length === 1 ? promotions[0] : null;

  return (
    <div aria-hidden={!open} className={menuPanelClass(open, tone)}>
      <div className="h-full px-12 pt-14 pb-6 flex justify-between gap-12">
        <div className="flex gap-16 min-w-0">
          {promotions.map((p) => (
            <nav key={p.id} aria-label={p.name} className="flex flex-col gap-2.5 min-w-0">
              <Link href={promotionHref(p)} tabIndex={open ? 0 : -1} onClick={onClose}
                className={`w-fit max-w-[260px] truncate mb-2 text-[12px] sm:text-[13px] font-medium uppercase tracking-normal ${tone.on}`}>
                {p.name}
              </Link>
              {(levels[p.slug] || []).map((n) => (
                <Link key={n} href={`${promotionHref(p)}?discount=${n}`} tabIndex={open ? 0 : -1} onClick={onClose}
                  className={`w-fit text-[12px] sm:text-[13px] uppercase tracking-normal transition-colors ${tone.off}`}>
                  {n}%
                </Link>
              ))}
            </nav>
          ))}
        </div>

        {banner?.bannerUrl && (
          <Link href={promotionHref(banner)} tabIndex={-1} onClick={onClose}
            className="group/col relative block shrink-0 aspect-[3/4] overflow-hidden bg-white/10" style={{ height: MENU_IMAGE_HEIGHT }}>
            <SiteImage src={banner.bannerUrl} alt={banner.name} fill sizes="320px"
              className="object-cover transition-transform duration-700 group-hover/col:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
            <p className="absolute bottom-6 inset-x-0 px-3 text-center text-[12px] sm:text-[13px] uppercase tracking-normal text-white">{banner.name}</p>
          </Link>
        )}
      </div>
    </div>
  );
}
