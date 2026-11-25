"use client";
import { formatVND } from '@/utils/formatCurrency';
import { useT } from '@/i18n/LanguageProvider';

/** Dòng chiết khấu trong tóm tắt giá (giỏ hàng / thanh toán): chỉ 1 khoản giảm được áp, không cộng dồn. */
export default function DiscountRows({ pricing, coupon }) {
  const { t } = useT();
  const label = 'text-[10px] sm:text-xs uppercase tracking-normal text-[#6B6B6B]';
  return (
    <>
      {pricing.memberAmount > 0 && (
        <div className="flex justify-between">
          <span className={label}>{t('coupon.memberDiscount')}</span>
          <span className="text-[11px] sm:text-xs text-[#111]">-{formatVND(pricing.memberAmount)}</span>
        </div>
      )}
      {pricing.couponAmount > 0 && (
        <div className="flex justify-between">
          <span className={label}>{t('coupon.discount', { code: coupon?.code })}</span>
          <span className="text-[11px] sm:text-xs text-[#111]">-{formatVND(pricing.couponAmount)}</span>
        </div>
      )}
      {pricing.couponSkipped && (
        <div className="flex justify-between">
          <span className={label}>{t('coupon.code', { code: coupon?.code })}</span>
          <span className="text-[11px] sm:text-xs text-[#9E9E9E]">{t('coupon.notApplied')}</span>
        </div>
      )}
    </>
  );
}
