"use client";
import useCartStore from '../store/useCartStore.js';
import toast from 'react-hot-toast';
import { track } from '@/lib/tracking/tracker';
import { useT } from '@/i18n/LanguageProvider';

/**
 * useCart — wrapper around cart store with toast notifications
 */
const useCart = () => {
  const store = useCartStore();
  const { t } = useT();

  const addToCart = (item, options = { showToast: true }) => {
    const existing = store.items.find(i => i.product === item.product && i.size === item.size && i.color === item.color);
    const existingQty = existing ? existing.qty : 0;
    const requestedQty = item.qty || 1;
    
    if (item.stock !== undefined && (existingQty + requestedQty > item.stock)) {
      toast.error(t('cart.stockLimit', { n: item.stock }));
      return;
    }

    store.addItem(item);
    // source: nơi khách bấm thêm vào giỏ (product_page, buy_now, chatbot...) để đo hiệu quả từng kênh
    track('add_to_cart', {
      productId: item.product,
      name: item.name,
      size: item.size,
      qty: requestedQty,
      price: item.price,
      source: options.source || 'website',
    });
    
    if (options.showToast) {
      toast.success(t('cart.added', { name: item.name }), {
        icon: '🛍️',
        duration: 2000,
      });
    }
  };

  const removeFromCart = (product, size, color, name) => {
    store.removeItem(product, size, color);
    track('remove_from_cart', { productId: product, size });
    toast.success(t('cart.removed', { name }));
  };

  const updateQuantity = (product, size, color, qty) => {
    store.updateQty(product, size, color, qty);
  };

  return {
    items: store.items,
    coupon: store.coupon,
    discountAmount: store.discountAmount,
    isOpen: store.isOpen,
    totalQty: store.totalQty(),
    itemsPrice: store.itemsPrice(),
    shippingPrice: store.shippingPrice(),
    totalPrice: store.totalPrice(),
    openCart: store.openCart,
    closeCart: store.closeCart,
    toggleCart: store.toggleCart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart: store.clearCart,
    applyCoupon: store.applyCoupon,
    removeCoupon: store.removeCoupon,
  };
};

export default useCart;
