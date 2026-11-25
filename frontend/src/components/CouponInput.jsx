"use client";
import { X } from 'lucide-react';
import useCoupon from '@/hooks/useCoupon';
import { formatVND } from '@/utils/formatCurrency';
import { useT } from '@/i18n/LanguageProvider';

const CouponInput = () => {
  const { t } = useT();
  const { code, setCode, isLoading, coupon, discountAmount, apply, remove } = useCoupon();

  if (coupon) {
    return (
      <div className="flex items-center justify-between py-3" style={{ border: '1px solid #E5E5E5' }}>
        <div className="px-4">
          <p className="text-[11px] sm:text-xs font-semibold text-[#111] uppercase tracking-normal">{coupon.code}</p>
          <p className="text-[10px] text-[#6B6B6B] mt-0.5">{coupon.description} — -{formatVND(discountAmount)}</p>
        </div>
        <button
          type="button" /* nằm trong form đặt hàng: không được gửi form */
          onClick={remove}
          className="px-4 text-[#6B6B6B] hover:text-[#DC2626] transition-colors"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-end gap-3">
      <input
        id="coupon-input"
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault(); // Enter trong ô mã chỉ áp mã, không gửi form đặt hàng
            apply();
          }
        }}
        placeholder={t('coupon.placeholder')}
        className="flex-1 min-w-0 bg-transparent border-0 border-b border-[#E5E5E5] rounded-none px-0 py-2 text-[10px] sm:text-xs text-[#111] placeholder-[#6B6B6B] uppercase focus:outline-none focus:border-[#111] focus:ring-0 transition-colors"
      />
      <button
        type="button" /* nằm trong form đặt hàng: bấm Áp dụng không được đặt hàng */
        onClick={apply}
        disabled={isLoading}
        className="text-[10px] sm:text-xs uppercase tracking-normal text-[#111] px-5 py-2 hover:bg-[#F5F5F5] disabled:opacity-50 transition-colors duration-150 flex-shrink-0"
        style={{ border: '1px solid #111' }}
      >
        {t('coupon.apply')}
      </button>
    </div>
  );
};

export default CouponInput;
