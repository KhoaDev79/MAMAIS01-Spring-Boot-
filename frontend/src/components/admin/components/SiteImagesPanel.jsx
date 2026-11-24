"use client";
import { useCallback } from 'react';
import { ExternalLink } from 'lucide-react';
import Spinner from '@/components/ui/Spinner';
import SiteImageCard from '@/components/admin/components/SiteImageCard';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getSiteImagesAPI } from '@/api/uploadApi';
import { ADMIN_SLOTS } from '@/lib/siteImages';

const PAGE_OF = { 'Menu SHOP': '/', 'Trang Trợ giúp': '/help', 'Trang đăng nhập': '/auth' };

/**
 * Admin → Product Grid → "Ảnh Menu · Đăng nhập · Trợ giúp": ảnh không thuộc bố cục trang nào (menu SHOP, nền trang
 * đăng nhập, đầu trang Trợ giúp). "Đổi ảnh" tải lên Cloudinary và lưu ngay; "Khôi phục" về ảnh gốc trong code.
 */
export default function SiteImagesPanel() {
  const load = useCallback(() => getSiteImagesAPI().then(({ data }) => data.images || {}), []);
  const { data: overrides, isLoading, setData } = useAsyncData(load);
  // đổi / khôi phục ảnh → cập nhật danh sách "đã thay" ngay
  const setCustom = (key, url) => setData((d) => { const n = { ...(d || {}) }; if (url) n[key] = url; else delete n[key]; return n; });

  const groups = [...new Set(ADMIN_SLOTS.map((s) => s.group))];
  const changed = ADMIN_SLOTS.filter((s) => overrides?.[s.key]).length;

  if (isLoading && !overrides) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  return (
    <div className="space-y-10">
      <p className="text-xs text-[#6B6B6B] max-w-2xl">
        Bấm <b className="text-[#111]">Đổi ảnh</b> để tải ảnh mới lên — lưu ngay, website cập nhật ngay, không cần bấm lưu.
        {' '}{changed > 0 ? `${changed} vị trí đang dùng ảnh đã thay.` : 'Tất cả vị trí đang dùng ảnh gốc.'}
      </p>
      {groups.map((group) => (
        <section key={group}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs uppercase tracking-normal font-medium text-[#111]">{group}</p>
            {PAGE_OF[group] && (
              <a href={PAGE_OF[group]} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#6B6B6B] hover:text-[#111]">
                Xem trang <ExternalLink size={12} />
              </a>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {ADMIN_SLOTS.filter((s) => s.group === group).map((slot) => (
              <SiteImageCard key={slot.key} slot={slot} custom={overrides?.[slot.key]} onChange={(url) => setCustom(slot.key, url)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
