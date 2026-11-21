"use client";
import { MapPin } from 'lucide-react';
import { useT } from '@/i18n/LanguageProvider';

/** Địa chỉ cửa hàng (hiển thị). */
export const STORE_ADDRESS = '496/32/15 Dương Quảng Hàm, Phường An Nhơn, TP. Hồ Chí Minh';

/**
 * Toạ độ chính xác của cửa hàng: Google Maps → chuột phải đúng chỗ cửa hàng → bấm dòng toạ độ đầu tiên để copy.
 * Ghim bằng toạ độ → chỉ 1 marker đúng chỗ. Để null thì tạm tìm theo địa chỉ (Google có thể ra nhiều kết quả hẻm 496).
 */
export const STORE_LATLNG = '10.836549,106.685004';

const q = encodeURIComponent(STORE_LATLNG || STORE_ADDRESS);
// Bản nhúng không cần API key, ghim marker tại toạ độ / địa chỉ
const EMBED_URL = `https://maps.google.com/maps?q=${q}&z=17&hl=vi&output=embed`;
// Mở Google Maps (app trên điện thoại) ở chế độ chỉ đường tới cửa hàng
export const DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${q}`;

/**
 * Bản đồ Google có ghim cửa hàng. Bấm vào bản đồ hoặc nút "Chỉ đường" → mở Google Maps chỉ đường.
 * Lớp link trong suốt phủ lên iframe để cả bản đồ bấm được (iframe khác domain không bắt được click).
 */
export default function StoreMap({ className = '' }) {
  const { lang } = useT();
  const label = lang === 'en' ? 'Get directions' : 'Chỉ đường';
  return (
    <div className={className}>
      <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#E5E5E5] bg-[#F5F5F5]">
        <iframe
          title={lang === 'en' ? 'Store location map' : 'Bản đồ cửa hàng'}
          src={EMBED_URL}
          className="absolute inset-0 h-full w-full border-0 grayscale-[20%]"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          tabIndex={-1}
        />
        <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" aria-label={label}
          className="absolute inset-0 z-10" />
      </div>
      <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-2 text-[13px] uppercase tracking-[0.02em] text-[#111] underline underline-offset-4 hover:opacity-60">
        <MapPin size={15} strokeWidth={1.5} />
        {label}
      </a>
    </div>
  );
}
