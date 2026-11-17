"use client";
import { useState } from 'react';
import { validateCouponAPI } from '../api/couponApi.js';
import useCartStore from '../store/useCartStore.js';
import toast from 'react-hot-toast';
import { useT } from '@/i18n/LanguageProvider';

/**
 * useCoupon — handles coupon validation and apply/remove flow
 */
const useCoupon = () => {
  const [code, setCode] = useState('');
  const { t } = useT();
  const [isLoading, setIsLoading] = useState(false);
  const { coupon, discountAmount, applyCoupon, removeCoupon, itemsPrice } = useCartStore();

  const apply = async () => {
    if (!code.trim()) {
      toast.error(t('coupon.enterCode'));
      return;
    }
    setIsLoading(true);
    try {
      const { data } = await validateCouponAPI({ code: code.trim(), orderTotal: itemsPrice() });
      applyCoupon(data.coupon, data.discountAmount);
      toast.success(t('coupon.applied', { code: data.coupon.code }), { icon: '🎉' });
      setCode('');
    } catch (error) {
      toast.error(error.response?.data?.message || t('coupon.invalid'));
    } finally {
      setIsLoading(false);
    }
  };

  const remove = () => {
    removeCoupon();
    setCode('');
    toast.success(t('coupon.removed'));
  };

  return { code, setCode, isLoading, coupon, discountAmount, apply, remove };
};

export default useCoupon;
