"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { getProductByIdAPI } from '@/api/productApi';
import useCartStore from '@/store/useCartStore';
import { track } from '@/lib/tracking/tracker';
import { cartPromoFields } from '@/utils/cartPricing';

/**
 * Mua lại: lấy GIÁ và TỒN KHO HIỆN TẠI của từng món rồi thêm vào giỏ; bỏ qua món đã ngừng bán / hết size và báo cho khách.
 * Số lượng không vượt tồn kho (tính cả số đang có sẵn trong giỏ).
 */
export function useRebuy() {
  const [busyId, setBusyId] = useState(null);
  const { t } = useT();

  const rebuy = useCallback(async (order) => {
    setBusyId(order._id);
    try {
      const ids = [...new Set(order.items.map((i) => i.product).filter(Boolean))];
      const products = new Map();
      await Promise.all(ids.map((id) => getProductByIdAPI(id)
        .then(({ data }) => products.set(id, data.product))
        .catch(() => {})));

      const store = useCartStore.getState();
      const added = [];
      const skipped = [];
      for (const item of order.items) {
        const p = products.get(item.product);
        const variant = p?.variants?.find((v) => v.size === item.size);
        const inCart = store.items.find((c) => c.product === item.product && c.size === item.size && !c.color)?.qty || 0;
        const canAdd = Math.min(item.qty, (variant?.stock || 0) - inCart);
        if (!p || p.isActive === false || canAdd <= 0) {
          skipped.push(item.name);
          continue;
        }
        useCartStore.getState().addItem({
          product: p._id,
          name: p.name,
          image: p.images?.[0] || item.image || '',
          price: p.price,
          ...cartPromoFields(p),
          size: item.size,
          qty: canAdd,
          stock: variant.stock,
        });
        track('add_to_cart', { productId: p._id, name: p.name, size: item.size, qty: canAdd, price: p.price, source: 'rebuy' });
        added.push(canAdd < item.qty ? t('account.orders.rebuyLeft', { name: p.name, n: canAdd }) : p.name);
      }

      if (added.length === 0) {
        toast.error(t('account.orders.rebuyNone'));
        return;
      }
      if (skipped.length) {
        toast(t('account.orders.rebuyPartial', { n: added.length, names: skipped.join(', ') }), { icon: 'ℹ️', duration: 5000 });
      } else {
        toast.success(t('account.orders.rebuyOk', { n: added.length }));
      }
      useCartStore.getState().openCart?.();
    } finally {
      setBusyId(null);
    }
  }, [t]);

  return { rebuy, rebuyingId: busyId };
}
