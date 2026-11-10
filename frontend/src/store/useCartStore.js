import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '@/utils/constants';

const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      coupon: null,        // { code, discountType, discountValue, description }
      discountAmount: 0,
      isOpen: false,       // CartDrawer open state

      // Open/close drawer
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((s) => ({ isOpen: !s.isOpen })),

      // Add item — merge if same product+size+color
      addItem: (item) => {
        const { items } = get();
        const key = `${item.product}-${item.size}-${item.color}`;
        const existing = items.find((i) => `${i.product}-${i.size}-${i.color}` === key);

        if (existing) {
          set({
            items: items.map((i) =>
              `${i.product}-${i.size}-${i.color}` === key
                ? { ...i, qty: i.qty + (item.qty || 1) }
                : i
            ),
          });
        } else {
          set({ items: [...items, { ...item, qty: item.qty || 1 }] });
        }
      },

      // Remove item
      removeItem: (product, size, color) => {
        set({
          items: get().items.filter(
            (i) => !(i.product === product && i.size === size && i.color === color)
          ),
        });
      },

      // Update quantity
      updateQty: (product, size, color, qty) => {
        if (qty <= 0) {
          get().removeItem(product, size, color);
          return;
        }
        set({
          items: get().items.map((i) =>
            i.product === product && i.size === size && i.color === color ? { ...i, qty } : i
          ),
        });
      },

      // Clear cart
      clearCart: () => set({ items: [], coupon: null, discountAmount: 0 }),

      // Apply coupon result
      applyCoupon: (coupon, discountAmount) => set({ coupon, discountAmount }),
      removeCoupon: () => set({ coupon: null, discountAmount: 0 }),

      // Computed — total quantity
      totalQty: () => get().items.reduce((acc, i) => acc + i.qty, 0),

      // Computed — items subtotal
      itemsPrice: () => get().items.reduce((acc, i) => acc + i.price * i.qty, 0),

      // Computed — shipping price
      shippingPrice: () => {
        const subtotal = get().itemsPrice() - get().discountAmount;
        return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : get().items.length > 0 ? SHIPPING_FEE : 0;
      },

      // Computed — final total
      totalPrice: () => {
        const { itemsPrice, discountAmount, shippingPrice } = get();
        return Math.max(0, itemsPrice() - discountAmount + shippingPrice());
      },
    }),
    {
      name: 'cart-store',
      partialize: (state) => ({
        items: state.items,
        coupon: state.coupon,
        discountAmount: state.discountAmount,
      }),
    }
  )
);

export default useCartStore;
