import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { validateCouponAPI } from '../api/couponApi.js';
import { couponBase } from '../utils/cartPricing.js';

const subtotal = (items) => items.reduce((acc, i) => acc + i.price * i.qty, 0);

/**
 * Tiền giảm ước tính ngay khi giỏ đổi (chưa chờ server): % tính theo tiền hàng mới nhưng không vượt số đã giảm
 * lúc áp mã (trần giảm tối đa của mã); mã cố định không vượt tiền hàng.
 */
const estimateDiscount = (coupon, previous, itemsPrice) => {
  if (!coupon) return 0;
  const value = Number(coupon.discountValue) || 0;
  const raw = coupon.discountType === 'percent' ? Math.round((itemsPrice * value) / 100) : value;
  const capped = coupon.discountType === 'percent' && previous > 0 ? Math.min(raw, Math.max(previous, 0)) : raw;
  return Math.max(0, Math.min(capped, itemsPrice));
};

let revalidateSeq = 0;

const useCartStore = create(
  persist(
    (set, get) => {
      /**
       * Giỏ đổi → tính lại tiền giảm ngay, rồi hỏi server (mức tối thiểu / trần giảm); server từ chối thì gỡ mã.
       * Mã chỉ tính trên tiền hàng GIÁ THƯỜNG (hàng khuyến mãi không áp mã) → giỏ chỉ còn hàng khuyến mãi thì gỡ mã.
       */
      const afterItemsChange = () => {
        const { coupon, discountAmount, items } = get();
        if (!coupon) return;
        const itemsPrice = couponBase(items);
        if (itemsPrice <= 0) { set({ coupon: null, discountAmount: 0 }); return; }
        set({ discountAmount: estimateDiscount(coupon, discountAmount, itemsPrice) });
        const seq = ++revalidateSeq;
        validateCouponAPI({ code: coupon.code, orderTotal: itemsPrice })
          .then(({ data }) => {
            if (seq !== revalidateSeq || get().coupon?.code !== coupon.code) return;
            set({ discountAmount: data.discountAmount });
          })
          .catch((error) => {
            if (seq !== revalidateSeq || get().coupon?.code !== coupon.code) return;
            if (error?.response?.status === 400) set({ coupon: null, discountAmount: 0 });
          });
      };

      return {
      items: [],
      coupon: null,        // { code, discountType, discountValue, description }
      discountAmount: 0,
      isOpen: false,       // CartDrawer open state
      peek: false,         // mở tạm sau khi thêm hàng → tự đóng nếu khách không thao tác (chỉ UI, không lưu)

      // Open/close drawer
      openCart: () => set({ isOpen: true, peek: false }),
      peekCart: () => set({ isOpen: true, peek: true }),
      stopPeek: () => set({ peek: false }),
      closeCart: () => set({ isOpen: false, peek: false }),
      toggleCart: () => set((s) => ({ isOpen: !s.isOpen, peek: false })),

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
        afterItemsChange();
      },

      // Remove item
      removeItem: (product, size, color) => {
        set({
          items: get().items.filter(
            (i) => !(i.product === product && i.size === size && i.color === color)
          ),
        });
        afterItemsChange();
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
        afterItemsChange();
      },

      /**
       * Cập nhật giá theo server (chương trình khuyến mãi vừa bắt đầu / kết thúc, admin đổi giá). `prices`: { productId:
       * { price, originalPrice, promotion } } từ /promotions/prices. Sản phẩm không có trong kết quả (đã xóa) giữ nguyên
       * để server báo lỗi rõ ràng khi đặt. Trả về tên các món đã đổi giá.
       */
      syncPrices: (prices) => {
        const changed = [];
        const items = get().items.map((i) => {
          const p = prices?.[i.product];
          if (!p || typeof p.price !== 'number') return i;
          const promotionId = p.promotion?.id ?? null;
          if (p.price === i.price && promotionId === (i.promotionId ?? null)) return i;
          if (p.price !== i.price) changed.push(i.name);
          return {
            ...i,
            price: p.price,
            promotionId,
            promotionName: p.promotion?.name ?? null,
            listPrice: p.promotion ? p.originalPrice ?? null : null,
          };
        });
        if (items.some((i, idx) => i !== get().items[idx])) {
          set({ items });
          afterItemsChange();
        }
        return changed;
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
      // Phí ship không tính trên website: shop liên hệ báo phí riêng cho khách (hiện "Liên hệ")
      shippingPrice: () => 0,

      // Computed — final total
      totalPrice: () => {
        const { itemsPrice, discountAmount } = get();
        return Math.max(0, itemsPrice() - discountAmount);
      },
      };
    },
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
