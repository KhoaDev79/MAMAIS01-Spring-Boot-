"use client";
import { formatVND } from '@/utils/formatCurrency';

/** Dòng chiết khấu trong tóm tắt giá (giỏ hàng / thanh toán): chỉ 1 khoản giảm được áp, không cộng dồn. */
export default function DiscountRows({ pricing, coupon }) {
  const label = 'text-xs uppercase tracking-normal text-[#6B6B6B]';
  return (
    <>
      {pricing.memberAmount > 0 && (
        <div className="flex justify-between">
          <span className={label}>Chiết khấu</span>
          <span className="text-xs text-[#111]">-{formatVND(pricing.memberAmount)}</span>
        </div>
      )}
      {pricing.couponAmount > 0 && (
        <div className="flex justify-between">
          <span className={label}>Giảm giá ({coupon?.code})</span>
          <span className="text-xs text-[#111]">-{formatVND(pricing.couponAmount)}</span>
        </div>
      )}
      {pricing.couponSkipped && (
        <div className="flex justify-between">
          <span className={label}>Mã {coupon?.code}</span>
          <span className="text-xs text-[#9E9E9E]">Không áp dụng</span>
        </div>
      )}
    </>
  );
}
