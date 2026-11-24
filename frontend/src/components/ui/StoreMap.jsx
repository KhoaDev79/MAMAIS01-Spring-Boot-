"use client";
import { MapPin } from 'lucide-react';
import { useT } from '@/i18n/LanguageProvider';
import { MAP_EMBED_URL as EMBED_URL, DIRECTIONS_URL } from '@/lib/storeInfo';

// địa chỉ / toạ độ cửa hàng nằm ở lib/storeInfo.js (dùng chung cho trang Liên hệ)
export { STORE_ADDRESS, STORE_LATLNG, DIRECTIONS_URL } from '@/lib/storeInfo';

/**
 * Bản đồ Google có ghim cửa hàng. Bấm vào bản đồ hoặc nút "Chỉ đường" → mở Google Maps chỉ đường.
 * Lớp link trong suốt phủ lên iframe để cả bản đồ bấm được (iframe khác domain không bắt được click).
 */
/**
 * `frameClass`: khung bản đồ (mặc định 4:3) · `showLink`: nút "Chỉ đường" dưới bản đồ ·
 * `overlayLink`: nút "Chỉ đường" nhỏ ở góc dưới bên trái bản đồ (cạnh ô ảnh vệ tinh của Google, không che nút nào).
 */
export default function StoreMap({ className = '', frameClass = 'aspect-[4/3]', showLink = true, overlayLink = false }) {
  const { lang } = useT();
  const label = lang === 'en' ? 'Get directions' : 'Chỉ đường';
  return (
    <div className={className}>
      <div className={`relative ${frameClass} w-full overflow-hidden border border-[#E5E5E5] bg-[#F5F5F5]`}>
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
        {overlayLink && (
          <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer"
            className="absolute bottom-[12px] left-[60px] z-20 inline-flex items-center gap-1.5 h-7 px-2.5 bg-white text-[#111] text-[10px] uppercase tracking-[0.08em] shadow-[0_1px_3px_rgba(0,0,0,0.2)] hover:bg-[#111] hover:text-white transition-colors">
            <MapPin size={12} strokeWidth={1.5} />
            {label}
          </a>
        )}
      </div>
      {showLink && <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-2 text-[13px] uppercase tracking-[0.02em] text-[#111] underline underline-offset-4 hover:opacity-60">
        <MapPin size={15} strokeWidth={1.5} />
        {label}
      </a>}
    </div>
  );
}
