"use client";
import { useState } from 'react';
import { validateCouponAPI } from '../api/couponApi.js';
import useCartStore from '../store/useCartStore.js';
import toast from 'react-hot-toast';

/**
 * useCoupon — handles coupon validation and apply/remove flow
 */
const useCoupon = () => {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { coupon, discountAmount, applyCoupon, removeCoupon, itemsPrice } = useCartStore();

  const apply = async () => {
    if (!code.trim()) {
      toast.error('Vui lòng nhập mã giảm giá');
      return;
    }
    setIsLoading(true);
    try {
      const { data } = await validateCouponAPI({ code: code.trim(), orderTotal: itemsPrice() });
      applyCoupon(data.coupon, data.discountAmount);
      toast.success(`Áp dụng mã "${data.coupon.code}" thành công!`, { icon: '🎉' });
      setCode('');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Mã giảm giá không hợp lệ');
    } finally {
      setIsLoading(false);
    }
  };

  const remove = () => {
    removeCoupon();
    setCode('');
    toast.success('Đã xóa mã giảm giá');
  };

  return { code, setCode, isLoading, coupon, discountAmount, apply, remove };
};

export default useCoupon;
