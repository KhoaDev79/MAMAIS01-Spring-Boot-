"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { X, ShoppingBag, Trash2 } from 'lucide-react';
import useCart from '@/hooks/useCart';
import { formatVND } from '@/utils/formatCurrency';
import CouponInput from '@/components/CouponInput';
import useAuthStore from '@/store/useAuthStore';
import useMemberPricing from '@/hooks/useMemberPricing';
import useCartPriceSync from '@/hooks/useCartPriceSync';
import DiscountRows from '@/components/DiscountRows';
import { sizeText } from '@/utils/sizeLabel';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';
import CartRecommendations from '@/components/CartRecommendations';
import useCartStore from '@/store/useCartStore';

const PEEK_MS = 4000; // giỏ tự mở sau khi thêm hàng → tự đóng sau 4 giây nếu khách không thao tác

const CartDrawer = () => {
  const { t } = useT();
  const {
    items, isOpen, closeCart, removeFromCart, updateQuantity,
    itemsPrice, coupon,
  } = useCart();
  const pricing = useMemberPricing();
  const { shippingPrice, totalPrice } = pricing;
  const token = useAuthStore((s) => s.token);
  useCartPriceSync(isOpen); // mở giỏ → cập nhật giá nếu chương trình khuyến mãi vừa bắt đầu / kết thúc
  const peek = useCartStore((s) => s.peek);
  const stopPeek = useCartStore((s) => s.stopPeek);

  const [hovering, setHovering] = useState(false);
  if (!isOpen && hovering) setHovering(false); // giỏ đóng khi chuột còn bên trong → lần mở sau đếm giờ bình thường

  // Mở tạm sau khi thêm hàng: hết giờ thì tự đóng. Rê chuột trong giỏ → tạm dừng (rời ra thì đếm lại từ đầu);
  // bấm, chạm, cuộn, gõ phím trong giỏ → giữ giỏ mở hẳn
  useEffect(() => {
    if (!isOpen || !peek || hovering) return undefined;
    const timer = setTimeout(closeCart, PEEK_MS);
    return () => clearTimeout(timer);
  }, [isOpen, peek, hovering, closeCart]);
  const hold = peek ? stopPeek : undefined;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 bg-black/30 z-[60]"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.25 }}
            onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)} onPointerDown={hold} onWheel={hold} onTouchStart={hold} onKeyDown={hold} onFocusCapture={hold}
            className="fixed right-0 top-0 h-full w-[460px] max-w-full bg-white z-[70] flex flex-col"
            style={{ borderLeft: '1px solid #E5E5E5' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5" style={{ borderBottom: '1px solid #E5E5E5' }}>
              <h2 className="text-[11px] sm:text-sm font-semibold tracking-normal text-[#111] uppercase">
                {t('cart.title')}
                {items.length > 0 && (
                  <span className="text-[#6B6B6B] font-normal ml-2">({items.length})</span>
                )}
              </h2>
              <button
                onClick={closeCart}
                className="text-[#111] hover:opacity-60 transition-opacity"
              >
                <X size={18} strokeWidth={1.5} className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              </button>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto">
              {items.length === 0 ? (
                <>
                <div className="flex flex-col items-center justify-center pt-20 pb-10">
                  <ShoppingBag size={32} strokeWidth={1.5} className="text-[#D4D4D4]" />
                  <p className="text-[11px] sm:text-sm uppercase tracking-normal text-[#6B6B6B] mt-4">{t('cart.empty')}</p>
                  <p className="text-[10px] sm:text-xs text-[#6B6B6B] mt-1">{t('cart.emptyText')}</p>
                  <Link
                    href="/shop"
                    onClick={closeCart}
                    className="text-[10px] sm:text-xs uppercase tracking-normal text-[#111] px-8 py-3 mt-6 hover:bg-[#F5F5F5] transition-colors duration-150"
                    style={{ border: '1px solid #111' }}
                  >
                    {t('cart.continue')}
                  </Link>
                </div>
                {/* Giỏ trống: vẫn gợi ý (bán chạy, hoặc theo sở thích nếu khách đồng ý cookie) */}
                <CartRecommendations placement="cart" onNavigate={closeCart} />
                </>
              ) : (
                <>
                  {items.map((item) => (
                    <CartItem
                      key={`${item.product}-${item.size}-${item.color}`}
                      item={item}
                      onRemove={removeFromCart}
                      onQtyChange={updateQuantity}
                    />
                  ))}
                  {/* Gợi ý phối cùng: cuộn theo danh sách hàng, không chen vào phần tổng tiền / nút thanh toán */}
                  <CartRecommendations placement="cart" onNavigate={closeCart} />
                </>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="p-4 sm:p-6 bg-white" style={{ borderTop: '1px solid #E5E5E5' }}>
                {/* Coupon */}
                <CouponInput />

                {/* Price summary */}
                <div className="space-y-3 pt-5 mt-4 text-[11px] sm:text-sm" style={{ borderTop: '1px solid #E5E5E5' }}>
                  <div className="flex justify-between">
                    <span className="text-[10px] sm:text-xs uppercase tracking-normal text-[#6B6B6B]">{t('cart.subtotal')}</span>
                    <span className="text-[11px] sm:text-xs text-[#111]">{formatVND(itemsPrice)}</span>
                  </div>
                  <DiscountRows pricing={pricing} coupon={coupon} />
                  <div className="flex justify-between pb-3" style={{ borderBottom: '1px solid #E5E5E5' }}>
                    <span className="text-[10px] sm:text-xs uppercase tracking-normal text-[#6B6B6B]">{t('cart.shipping')}</span>
                    <span className="text-[11px] sm:text-xs text-[#111] font-medium">{shippingPrice === 0 ? t('cart.shippingContact') : formatVND(shippingPrice)}</span>
                  </div>
                  <div className="flex justify-between pt-1 pb-2">
                    <span className="text-[10px] sm:text-xs uppercase tracking-normal text-[#6B6B6B]">{t('cart.total')}</span>
                    <span className="text-[12px] sm:text-lg font-semibold text-[#111]">{formatVND(totalPrice)}</span>
                  </div>
                </div>

                {/* Thanh toán: ai cũng thanh toán được (khách vãng lai đặt hàng không cần tài khoản);
                    chưa đăng nhập thì có thêm lựa chọn đăng nhập để tự điền địa chỉ và theo dõi đơn */}
                <Link
                  href="/checkout"
                  onClick={closeCart}
                  className="block w-full py-3.5 sm:py-4 bg-[#111] text-white text-center text-[10px] sm:text-xs uppercase tracking-normal font-medium hover:bg-[#333] transition-colors duration-150 mt-4"
                >
                  {t('cart.checkout')}
                </Link>
                {!token && (
                  <Link
                    href="/auth?from=/checkout"
                    onClick={closeCart}
                    className="block w-full py-3.5 sm:py-4 mt-2 border border-[#111] text-[#111] text-center text-[10px] sm:text-xs uppercase tracking-normal font-medium hover:bg-[#F5F5F5] transition-colors duration-150"
                  >
                    {t('cart.signInToCheckout')}
                  </Link>
                )}
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

const CartItem = ({ item, onRemove, onQtyChange }) => {
  const { t } = useT();
  return (
  <div className="flex gap-3 sm:gap-4 px-4 sm:px-6 py-4" style={{ borderBottom: '1px solid #E5E5E5' }}>
    <SiteImage
      src={item.image}
      alt={item.name}
      width={64} height={64}
      className="w-16 h-16 object-cover flex-shrink-0 bg-[#F5F5F5]"
    />
    <div className="flex-1 min-w-0">
      <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-normal text-[#111]">{item.name}</p>
      <p className="text-[10px] sm:text-xs text-[#6B6B6B] mt-0.5">
        {sizeText(item.size)}
      </p>
      <p className="text-[11px] sm:text-xs font-semibold text-[#111] mt-1">
        {item.promotionId != null && item.listPrice > item.price && (
          <span className="mr-2 font-normal text-[#9E9E9E] line-through">{formatVND(item.listPrice)}</span>
        )}
        {formatVND(item.price)}
      </p>
      {item.promotionName && <p className="text-[10px] uppercase tracking-normal text-[#6B6B6B] mt-0.5">{item.promotionName}</p>}

      {/* Qty controls */}
      <div className="flex items-center gap-3 mt-2">
        <div className="flex items-center">
          <button
            onClick={() => onQtyChange(item.product, item.size, item.color, item.qty - 1)}
            className="w-6 h-6 flex items-center justify-center text-[11px] sm:text-xs text-[#111] hover:bg-[#F5F5F5] transition-colors"
            style={{ border: '1px solid #E5E5E5' }}
          >
            −
          </button>
          <span className="w-6 h-6 flex items-center justify-center text-[11px] sm:text-xs font-medium text-[#111]" style={{ borderTop: '1px solid #E5E5E5', borderBottom: '1px solid #E5E5E5' }}>
            {item.qty}
          </span>
          <button
            onClick={() => {
              if (item.qty >= (item.stock ?? 99)) {
                toast.error(t('cart.onlyLeft', { n: item.stock ?? 99 }));
                return;
              }
              onQtyChange(item.product, item.size, item.color, item.qty + 1);
            }}
            disabled={item.qty >= (item.stock ?? 99)}
            className="w-6 h-6 flex items-center justify-center text-[11px] sm:text-xs text-[#111] hover:bg-[#F5F5F5] transition-colors disabled:opacity-30"
            style={{ border: '1px solid #E5E5E5' }}
          >
            +
          </button>
        </div>
        <button
          onClick={() => onRemove(item.product, item.size, item.color, item.name)}
          className="text-[#6B6B6B] hover:text-[#DC2626] transition-colors"
          title={t('cart.removeTitle')}
        >
          <span className="text-[10px] uppercase font-medium tracking-normal underline underline-offset-2">{t('cart.remove')}</span>
        </button>
      </div>
    </div>
  </div>
);
};

export default CartDrawer;
