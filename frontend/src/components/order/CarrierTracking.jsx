"use client";
import { Truck } from 'lucide-react';
import { useT } from '@/i18n/LanguageProvider';
import { customerTracking } from '@/utils/tracking';

/** Khối "Vận chuyển · SPX Express": mã vận đơn + nút mở trang tra cứu của SPX (tab mới). Không có link → không hiện gì. */
export default function CarrierTracking({ order, className = '' }) {
  const { t } = useT();
  const tracking = customerTracking(order);
  if (!tracking) return null;
  return (
    <div className={className}>
      {/* Thông tin vận chuyển: icon căn giữa với 2 dòng chữ */}
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white border border-[#E5E5E5]">
          <Truck size={17} strokeWidth={1.5} className="text-[#111]" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.06em] text-[#6B6B6B]">{t('track.carrier')}</p>
          {tracking.number && (
            <p className="text-[12px] sm:text-sm text-[#111] truncate">{t('track.trackingNumber')}: <span className="font-mono font-semibold">{tracking.number}</span></p>
          )}
        </div>
      </div>
      {/* Nút phụ (viền) phủ ngang, cùng bo góc với nút "Tra cứu" — không tranh với nút chính */}
      <a href={tracking.url} target="_blank" rel="noopener noreferrer"
        className="mt-3 flex w-full items-center justify-center rounded-lg border border-[#111] bg-white py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-[#111] transition-colors hover:bg-[#111] hover:text-white">
        {t('track.follow')}
      </a>
    </div>
  );
}
