'use client';

import { useCallback } from 'react';
import { getMembershipAPI } from '@/api/membershipApi';
import useAuthStore from '@/store/useAuthStore';
import useCart from '@/hooks/useCart';
import { useAsyncData } from '@/hooks/useAsyncData';
import { memberAmount as memberAmountFor } from '@/utils/cartPricing';

// Hạng thành viên nạp 1 lần cho mỗi phiên đăng nhập (giỏ hàng + thanh toán dùng chung)
let cache = { token: null, promise: null };
const loadTier = (token) => {
  if (!token) return Promise.resolve(null);
  if (cache.token !== token) {
    cache = {
      token,
      promise: getMembershipAPI().then(({ data }) => data.membership?.tier || null).catch(() => {
        cache = { token: null, promise: null }; // lỗi mạng → lần sau thử lại
        return null;
      }),
    };
  }
  return cache.promise;
};

/**
 * Giá giỏ hàng có tính ưu đãi thành viên (9.7). Giống quy tắc server: KHÔNG cộng dồn — chỉ áp khoản giảm nhiều tiền hơn
 * giữa mã giảm giá và ưu đãi thành viên; bằng nhau → thành viên. Phí ship không tính (shop báo riêng) → tổng = tiền hàng − giảm.
 * Server luôn tính lại khi đặt hàng; đây chỉ để khách thấy đúng số tiền trước khi đặt.
 */
export default function useMemberPricing() {
  const cart = useCart();
  const token = useAuthStore((s) => s.token);
  const load = useCallback(() => loadTier(token), [token]);
  const { data: tier } = useAsyncData(load);

  const itemsPrice = cart.itemsPrice;
  const couponAmount = cart.coupon ? cart.discountAmount : 0;
  // Hàng khuyến mãi: chỉ giảm thêm phần chênh khi hạng có lợi hơn (không cộng dồn) — xem utils/cartPricing
  const memberAmount = tier ? Math.min(itemsPrice, memberAmountFor(tier.discountPercent, cart.items)) : 0;
  const useMember = memberAmount > 0 && memberAmount >= couponAmount;
  const discount = useMember ? memberAmount : couponAmount;
  const shippingPrice = 0;

  return {
    itemsPrice,
    tier: useMember ? tier : null,
    memberAmount: useMember ? memberAmount : 0,
    couponAmount: useMember ? 0 : couponAmount,
    couponSkipped: useMember && couponAmount > 0,
    shippingPrice,
    totalPrice: Math.max(0, itemsPrice - discount + shippingPrice),
  };
}
