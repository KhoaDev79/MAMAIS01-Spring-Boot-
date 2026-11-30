"use client";
import { useState } from 'react';
import { validateCouponAPI } from '../api/couponApi.js';
import useCartStore from '../store/useCartStore.js';
import { couponBase, hasSaleItems } from '../utils/cartPricing.js';
import toast from 'react-hot-toast';
import { useT } from '@/i18n/LanguageProvider';

/**
 * useCoupon — handles coupon validation and apply/remove flow
 */
const useCoupon = () => {
  const [code, setCodeState] = useState('');
  const [error, setError] = useState(''); // lỗi hiện ngay dưới ô mã (khung đỏ), không dùng toast
  const { t } = useT();
  const setCode = (v) => { setCodeState(v); setError(''); };
  const [isLoading, setIsLoading] = useState(false);
  const { coupon, discountAmount, applyCoupon, removeCoupon, items } = useCartStore();

  /** Trả về true nếu áp được mã; false → `error` có lỗi để ô nhập tô đỏ + focus. */
  const apply = async () => {
    if (!code.trim()) {
      setError(t('coupon.enterCode'));
      return false;
    }
    // Hàng khuyến mãi không áp mã giảm giá: mã chỉ tính trên tiền hàng giá thường (giống server)
    const orderTotal = couponBase(items);
    if (orderTotal <= 0 && hasSaleItems(items)) {
      setError(t('coupon.saleExcluded'));
      return false;
    }
    setIsLoading(true);
    setError('');
    try {
      const { data } = await validateCouponAPI({ code: code.trim(), orderTotal });
      applyCoupon(data.coupon, data.discountAmount);
      toast.success(t('coupon.applied', { code: data.coupon.code }), { icon: '🎉' });
      setCodeState('');
      return true;
    } catch (err) {
      setError(err.response?.data?.message || t('coupon.invalid'));
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const remove = () => {
    removeCoupon();
    setCode('');
    toast.success(t('coupon.removed'));
  };

  return { code, setCode, error, isLoading, coupon, discountAmount, apply, remove };
};

export default useCoupon;
