"use client";
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import useCartStore from '@/store/useCartStore';
import { getCurrentPricesAPI } from '@/api/promotionApi';
import { useT } from '@/i18n/LanguageProvider';

/**
 * Hỏi server giá hiện tại của các món trong giỏ (chương trình khuyến mãi vừa bắt đầu / kết thúc, admin đổi giá) và cập
 * nhật giỏ, báo khách món nào đổi giá. Lỗi mạng → bỏ qua (server vẫn kiểm tra giá khi đặt hàng).
 */
export async function syncCartPrices(t) {
  const ids = [...new Set(useCartStore.getState().items.map((i) => i.product))].slice(0, 100);
  if (!ids.length) return [];
  try {
    const { data } = await getCurrentPricesAPI(ids);
    const changed = useCartStore.getState().syncPrices(data.prices || {});
    if (changed.length) toast(t('cart.pricesUpdated', { names: changed.join(', ') }), { duration: 6000 });
    return changed;
  } catch {
    return [];
  }
}

/** Đồng bộ 1 lần mỗi khi `active` chuyển sang true (mở giỏ hàng, vào trang thanh toán). */
export default function useCartPriceSync(active) {
  const { t } = useT();
  useEffect(() => {
    if (active) syncCartPrices(t);
  }, [active, t]);
}
