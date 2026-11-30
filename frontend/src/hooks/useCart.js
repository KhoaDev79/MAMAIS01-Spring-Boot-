"use client";
import useCartStore from '../store/useCartStore.js';
import toast from 'react-hot-toast';
import { track } from '@/lib/tracking/tracker';
import { useT } from '@/i18n/LanguageProvider';
import { showAddedToCart } from '@/components/AddedToCartToast';

const MAX_QTY_PER_ITEM = 99;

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
    
    // Không rõ tồn kho → giới hạn 99/món (server vẫn kiểm tra lại khi đặt). Trả về false khi bị từ chối
    // để nơi gọi không báo "đã thêm vào giỏ" / chuyển sang thanh toán.
    const limit = Number.isFinite(item.stock) ? item.stock : MAX_QTY_PER_ITEM;
    if (requestedQty <= 0 || existingQty + requestedQty > limit) {
      toast.error(t('cart.stockLimit', { n: Math.max(0, limit) }));
      return false;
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
      showAddedToCart(item, { title: t('cart.addedTitle'), viewCart: t('cart.viewCart'), close: t('cart.close') });
    }
    return true;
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
