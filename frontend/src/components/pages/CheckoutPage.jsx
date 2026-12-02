"use client";
import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';;
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, ArrowLeft, Banknote, Building2, AlertTriangle, Info } from 'lucide-react';
import { createOrderAPI } from '@/api/orderApi';
import useCart from '@/hooks/useCart';
import useAuthStore from '@/store/useAuthStore';
import CouponInput from '@/components/CouponInput';
import { orderCode } from '@/utils/orderCode';
import DiscountRows from '@/components/DiscountRows';
import useMemberPricing from '@/hooks/useMemberPricing';
import useCartPriceSync, { syncCartPrices } from '@/hooks/useCartPriceSync';
import Logo from '@/components/ui/Logo';
import Modal from '@/components/ui/Modal';
import { formatVND } from '@/utils/formatCurrency';
import { PAYMENT_METHODS } from '@/utils/constants';
import { track } from '@/lib/tracking/tracker';
import { useHasMounted } from '@/hooks/useHasMounted';
import SearchSelect from '@/components/ui/SearchSelect';
import { useVnProvinces, findProvince, wardsOf, isCurrentAddress } from '@/lib/vnAddress';
import { sizeText } from '@/utils/sizeLabel';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';
import FieldError from '@/components/ui/FieldError';
import CartRecommendations from '@/components/CartRecommendations';
import useFieldErrors from '@/hooks/useFieldErrors';
import Turnstile, { TURNSTILE_ENABLED } from '@/components/ui/Turnstile';

const PAYMENT_ICONS = {
  cod: '/money.svg',
  bank_transfer: '/banking-bill-card.svg',
};

/**
 * Chỉ vẽ trang thanh toán sau khi đã chạy trên trình duyệt: lúc đó giỏ hàng và tài khoản đã được nạp
 * từ localStorage. Nếu vẽ ngay lúc hydrate, giỏ hàng tạm thời trống → bị chuyển về /shop khi F5,
 * và form mất thông tin tự điền (họ tên, SĐT, địa chỉ mặc định).
 */
const CheckoutPage = () => {
  const hasMounted = useHasMounted();
  if (!hasMounted) return null;
  return <CheckoutContent />;
};

/** Khóa ngẫu nhiên 32 ký tự hex (crypto.randomUUID chỉ có trên HTTPS / localhost → dùng getRandomValues). */
const newIdempotencyKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

const CheckoutContent = () => {
  const { t } = useT();
  const { items, coupon, itemsPrice, clearCart, updateQuantity, removeFromCart } = useCart();
  // 9.7: giá có ưu đãi thành viên (chỉ áp khoản giảm cao hơn giữa mã và hạng; server tính lại khi đặt)
  const pricing = useMemberPricing();
  const { shippingPrice, totalPrice } = pricing;
  const discountAmount = pricing.memberAmount + pricing.couponAmount;
  useCartPriceSync(true); // vào trang thanh toán → giá trong giỏ khớp giá hiện tại (khuyến mãi vừa bắt đầu / kết thúc)
  const { user, fetchMe } = useAuthStore();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const isOrderPlacedRef = useRef(false);
  // A1: 1 khóa cho lần đặt hàng này — gửi lại (bấm 2 lần / mạng chập chờn) thì server trả đúng đơn đã tạo
  const idempotencyKeyRef = useRef(null);
  const [showCodModal, setShowCodModal] = useState(false);
  const [guestOrderSuccess, setGuestOrderSuccess] = useState(null);
  const fe = useFieldErrors('co'); // lỗi từng ô: khung đỏ + chữ đỏ dưới ô, focus ô lỗi đầu tiên
  // Cloudflare Turnstile: token "người thật" bắt buộc khi đặt hàng (chống bot đặt đơn ảo); dùng 1 lần → mỗi lần gửi lấy token mới
  const [humanToken, setHumanToken] = useState('');
  const [humanError, setHumanError] = useState(''); // bấm đặt hàng khi chưa xác minh xong → chữ đỏ dưới ô xác minh
  const turnstileRef = useRef(null);
  const onHumanToken = useCallback((token) => { setHumanToken(token); if (token) setHumanError(''); }, []);

  const defaultAddress = user?.addresses?.find(a => a.isDefault) || user?.addresses?.[0] || {};
  const [form, setForm] = useState({
    fullName: defaultAddress.fullName || user?.name || '',
    email: user?.email || '',
    phone: defaultAddress.phone || user?.phone || '',
    street: defaultAddress.street || '',
    ward: defaultAddress.ward || '',
    district: '', // không còn cấp quận / huyện (sáp nhập 01/07/2025)
    province: defaultAddress.province || '',
    note: '',
    paymentMethod: 'cod',
  });

  // Đơn vị hành chính mới (34 tỉnh, bỏ cấp huyện) — địa chỉ cũ theo 63 tỉnh thì phải chọn lại
  const provinces = useVnProvinces();
  const selectedProvince = findProvince(provinces, form.province);
  const wardOptions = wardsOf(selectedProvince);
  const provinceValue = selectedProvince ? form.province : '';
  const wardValue = wardOptions.includes(form.ward) ? form.ward : '';
  const savedAddressOutdated = provinces.length > 0 && !!defaultAddress.province
    && !isCurrentAddress(provinces, defaultAddress.province, defaultAddress.ward);

  useEffect(() => {
    document.title = t('checkout.docTitle');
  }, [t]);

  useEffect(() => {
    if (items.length === 0 && !isOrderPlacedRef.current) {
      router.push('/shop');
    }
  }, [items.length, router]);

  // Tracking: khách vào bước thanh toán (ghi 1 lần mỗi lần mở trang)
  const checkoutTrackedRef = useRef(false);
  useEffect(() => {
    if (checkoutTrackedRef.current || items.length === 0) return;
    checkoutTrackedRef.current = true;
    track('begin_checkout', {
      itemCount: items.reduce((sum, i) => sum + i.qty, 0),
      value: itemsPrice, // useCart() trả về số đã tính sẵn, không phải hàm
    });
  }, [items, itemsPrice]);

  const handleProvinceChange = (province) => {
    fe.clear('province');
    setForm((f) => (f.province === province ? f : { ...f, province, district: '', ward: '' }));
  };

  const handleWardChange = (ward) => {
    fe.clear('ward');
    setForm((f) => ({ ...f, ward, district: '' }));
  };

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    fe.clear(e.target.name);
    // Chọn COD → nhắc khách để lại số Zalo trong ghi chú (chỉ nhắc, KHÔNG bắt buộc khi đặt hàng)
    if (e.target.name === 'paymentMethod' && e.target.value === 'cod') {
      setShowCodModal(true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Kiểm tra TẤT CẢ ô cùng lúc → tô đỏ mọi ô sai, focus + cuộn tới ô sai đầu tiên (theo thứ tự trên form)
    const required = (value, label) => (String(value || '').trim() ? '' : t('checkout.requireField', { field: label }));
    // SĐT Việt Nam: 10 số bắt đầu bằng 0 (chấp nhận +84 / 84, dấu cách, dấu chấm)
    const phoneDigits = form.phone.replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0');
    const ok = fe.show({
      fullName: required(form.fullName, t('checkout.fullName')),
      phone: required(form.phone, t('checkout.phone')) || (/^0\d{9}$/.test(phoneDigits) ? '' : t('checkout.invalidPhone')),
      email: required(form.email, 'Email') || (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()) ? '' : t('auth.invalidEmail')),
      street: required(form.street, t('checkout.street')),
      // Tỉnh / phường phải đúng danh sách MỚI (địa chỉ cũ theo 63 tỉnh coi như chưa chọn)
      province: required(provinceValue, t('checkout.province')),
      ward: required(wardValue, t('checkout.ward')),
    });
    if (!ok) return;
    if (TURNSTILE_ENABLED && !humanToken) {
      setHumanError(t('auth.humanCheck'));
      turnstileRef.current?.focus(); // cuộn tới ô xác minh (giống ô nhập sai)
      return;
    }

    const orderItems = items.map((item) => ({
      product: item.product,
      name: item.name,
      image: item.image,
      price: item.price,
      size: item.size,
      qty: item.qty,
    }));

    setIsLoading(true);
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = newIdempotencyKey();
    try {
      const { data } = await createOrderAPI({
        items: orderItems,
        shippingInfo: {
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          street: form.street,
          ward: form.ward,
          district: '',
          province: form.province,
          note: form.note,
        },
        paymentMethod: form.paymentMethod,
        couponCode: coupon?.code || '',
      }, idempotencyKeyRef.current, humanToken);
      idempotencyKeyRef.current = null; // đặt xong → lần đặt sau dùng khóa mới

      isOrderPlacedRef.current = true;
      track('purchase', {
        orderId: data.order._id,
        value: data.order.totalPrice,
        itemCount: orderItems.reduce((sum, i) => sum + i.qty, 0),
        paymentMethod: form.paymentMethod,
        couponUsed: Boolean(coupon?.code),
      });
      clearCart();
      let isGuestCheckout = !user || (typeof document !== 'undefined' && document.cookie.includes('guestMode=true'));

      if (!isGuestCheckout && user) {
        await fetchMe();
        // Token đã hết hạn (fetchMe xóa phiên) → đơn vẫn đặt được, hiện màn hình cảm ơn như khách thay vì đẩy sang /auth
        if (!useAuthStore.getState().token) isGuestCheckout = true;
      }
      toast.success(t('checkout.success'));
      
      if (isGuestCheckout) {
        setGuestOrderSuccess({
          orderCode: orderCode(data.order),
          items: orderItems,
          totalPrice,
          shippingPrice,
          discountAmount,
          shippingInfo: {
            fullName: form.fullName,
            email: form.email,
            phone: form.phone,
            address: [form.street, form.ward, form.province].filter(Boolean).join(', '),
            note: form.note
          }
        });
      } else {
        router.push(`/account/orders/${data.order._id}`);
      }
    } catch (error) {
      // Server đã trả lời "không hợp lệ" (400 / 422) → lần bấm sau là 1 lần đặt MỚI (khách sửa form) → khóa mới.
      // Mất mạng / hết thời gian chờ → GIỮ khóa: bấm lại sẽ nhận đúng đơn đã tạo (nếu có), không tạo đơn thứ 2.
      if ([400, 422].includes(error.response?.status)) idempotencyKeyRef.current = null;
      toast.error(error.response?.data?.message || t('checkout.failed'));
      // Giá vừa đổi (vd chương trình khuyến mãi vừa kết thúc) → cập nhật giỏ theo giá mới để khách xem lại rồi đặt tiếp
      if (error.response?.status === 400) syncCartPrices(t);
    } finally {
      turnstileRef.current?.reset(); // token đã dùng → lấy token mới cho lần bấm sau
      setIsLoading(false);
    }
  };

  const inputClass = "w-full bg-transparent border-0 border-b border-[#E5E5E5] rounded-none px-0 py-2 text-sm text-[#111] placeholder-[#6B6B6B] focus:outline-none focus:border-[#111] focus:ring-0 transition-colors";
  const labelClass = "block text-[10px] uppercase tracking-normal font-semibold text-[#6B6B6B] mb-1";

  return (
    <div className="pt-24 pb-16 md:pb-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-[14px] sm:text-xl font-semibold tracking-tight text-[#111] mb-8 sm:mb-10 text-center">{t('checkout.title')}</h1>

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 sm:gap-12">
            {/* ─── Left: Shipping + Payment ─── */}
            <div className="lg:col-span-2 space-y-0">
              {/* Shipping info */}
              <div className="pb-8 mb-8" style={{ borderBottom: '1px solid #E5E5E5' }}>
                <h2 className="text-[11px] sm:text-xs uppercase tracking-normal font-medium text-[#111] mb-6">{t('checkout.address')}</h2>
                <div className="grid grid-cols-2 gap-x-8 gap-y-5">
                  <div>
                    <label className={labelClass} htmlFor={fe.idOf('fullName')}>{t('checkout.fullName')} <span className="text-[#DC2626]">*</span></label>
                    <input {...fe.field('fullName')} name="fullName" autoComplete="name" value={form.fullName} onChange={handleChange} className={inputClass} placeholder={t('checkout.fullNamePh')} />
                    <FieldError id={fe.errorId('fullName')}>{fe.errors.fullName}</FieldError>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={fe.idOf('phone')}>{t('checkout.phone')} <span className="text-[#DC2626]">*</span></label>
                    <input {...fe.field('phone')} name="phone" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={handleChange} className={inputClass} placeholder="0901234567" />
                    <FieldError id={fe.errorId('phone')}>{fe.errors.phone}</FieldError>
                  </div>
                  <div className="col-span-2">
                    <label className={labelClass} htmlFor={fe.idOf('email')}>Email <span className="text-[#DC2626]">*</span></label>
                    <input {...fe.field('email')} type="email" name="email" autoComplete="email" value={form.email} onChange={handleChange} className={inputClass} placeholder="example@gmail.com" />
                    <FieldError id={fe.errorId('email')}>{fe.errors.email}</FieldError>
                  </div>
                  <div className="col-span-2">
                    <label className={labelClass} htmlFor={fe.idOf('street')}>{t('checkout.street')} <span className="text-[#DC2626]">*</span></label>
                    <input {...fe.field('street')} name="street" autoComplete="street-address" value={form.street} onChange={handleChange} className={inputClass} placeholder={t('checkout.streetPh')} />
                    <FieldError id={fe.errorId('street')}>{fe.errors.street}</FieldError>
                  </div>

                  <div className="col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
                    {savedAddressOutdated && !wardValue && (
                      <p className="sm:col-span-2 text-[11px] sm:text-xs text-[#92400E] bg-[#FEF6E7] px-3 py-2">
                        {t('checkout.outdatedAddress')}
                      </p>
                    )}
                    <div>
                      <label className={labelClass} htmlFor={fe.idOf('province')}>{t('checkout.province')} <span className="text-[#DC2626]">*</span></label>
                      <SearchSelect {...fe.field('province')} name="province" value={provinceValue} onChange={handleProvinceChange}
                        options={provinces.map((p) => p.n)} className={inputClass}
                        placeholder={provinces.length ? t('checkout.chooseProvince') : t('checkout.loading')} emptyText={t('checkout.noMatch')} />
                      <FieldError id={fe.errorId('province')}>{fe.errors.province}</FieldError>
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={fe.idOf('ward')}>{t('checkout.ward')} <span className="text-[#DC2626]">*</span></label>
                      <SearchSelect {...fe.field('ward')} name="ward" value={wardValue} onChange={handleWardChange} disabled={!selectedProvince}
                        options={wardOptions} className={`${inputClass} disabled:opacity-50 disabled:cursor-not-allowed`}
                        placeholder={t('checkout.chooseWard')} emptyText={t('checkout.noMatch')} />
                      <FieldError id={fe.errorId('ward')}>{fe.errors.ward}</FieldError>
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label className={labelClass}>{t('checkout.note')}</label>
                    <textarea name="note" value={form.note} onChange={handleChange} rows={2} className={`${inputClass} resize-none`} placeholder={t('checkout.notePh')} />
                  </div>
                </div>
              </div>

              {/* Payment method */}
              <div className="pb-8">
                <h2 className="text-[11px] sm:text-xs uppercase tracking-normal font-medium text-[#111] mb-6">{t('checkout.payment')}</h2>
                <div className="space-y-3">
                  {PAYMENT_METHODS.map((method) => {
                    const isSelected = form.paymentMethod === method.value;
                    return (
                      <div key={method.value}>
                        <label
                          className="flex items-center gap-4 p-4 cursor-pointer transition-colors duration-150 hover:bg-[#FAFAFA]"
                          style={{ border: `1px solid ${isSelected ? '#111' : '#E5E5E5'}` }}
                        >
                          {/* Custom radio */}
                          <div
                            className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0"
                            style={{ border: `1px solid ${isSelected ? '#111' : '#D4D4D4'}` }}
                          >
                            {isSelected && <div className="w-2 h-2 rounded-full bg-[#111]" />}
                          </div>
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={method.value}
                            checked={isSelected}
                            onChange={handleChange}
                            className="hidden"
                          />
                          <span className="text-[11px] sm:text-sm text-[#111]">{t(`checkout.methods.${method.value}`)}</span>
                        </label>

                        {isSelected && method.value === 'bank_transfer' && (
                          <div className="p-6 mt-3 bg-white" style={{ border: '1px solid #E5E5E5' }}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                              {/* Cột 1: QR Thanh toán */}
                              <div>
                                <h3 className="text-[11px] uppercase tracking-normal font-medium text-[#111] mb-4 pb-3" style={{ borderBottom: '1px solid #E5E5E5' }}>
                                  {t('checkout.scanToPay')}
                                </h3>
                                <div className="bg-white p-2 w-fit mb-5" style={{ border: '1px solid #E5E5E5' }}>
                                  {/* mã QR tạo động theo số tiền → ảnh ngoài, SiteImage hiện bằng <img> thường */}
                                  <SiteImage
                                    width={128} height={128}
                                    src={`https://vietqr.app/img?acc=1024460156&bank=Vietcombank&holder=TRAN+NAM+MINH+KHOA&template=compact&showinfo=false&amount=${totalPrice}&addInfo=${encodeURIComponent(items.length > 0 ? items[0].name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D') : 'THANH TOAN')}`}
                                    alt="VietQR Payment"
                                    className="w-32 h-32 object-contain"
                                  />
                                </div>
                                <div className="text-[11px] sm:text-[13px] text-[#111] space-y-2 w-full">
                                  <p className="flex justify-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">{t('checkout.bank')}</span>
                                    <span className="font-medium">Vietcombank</span>
                                  </p>
                                  <p className="flex justify-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">{t('checkout.account')}</span>
                                    <span className="font-medium">1024460156</span>
                                  </p>
                                  <p className="flex justify-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">{t('checkout.holder')}</span>
                                    <span className="font-medium">TRAN NAM MINH KHOA</span>
                                  </p>
                                  <p className="flex justify-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">{t('checkout.amount')}</span>
                                    <span className="font-bold">{formatVND(totalPrice)}</span>
                                  </p>
                                  <p className="flex items-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">{t('checkout.content')}</span>
                                    <span className="font-bold break-words">{items.length > 0 ? items[0].name : 'THANH TOAN'}</span>
                                  </p>
                                </div>
                              </div>

                              {/* Cột 2: Xác nhận đơn hàng */}
                              <div>
                                <h3 className="text-[11px] uppercase tracking-normal font-medium text-[#111] mb-4 pb-3" style={{ borderBottom: '1px solid #E5E5E5' }}>
                                  {t('checkout.confirmOrder')}
                                </h3>
                                <div className="bg-white p-2 w-fit mb-5" style={{ border: '1px solid #E5E5E5' }}>
                                  <SiteImage
                                    src="https://res.cloudinary.com/bziesgty/image/upload/v1783027193/z8001581559973_bf2ae33c6d3df7b5ec185bfe5dc13402_pwmybn.jpg"
                                    alt="Zalo QR" width={128} height={128}
                                    className="w-32 h-32 object-contain"
                                  />
                                </div>
                                <div className="text-[11px] sm:text-[13px] text-[#111] space-y-2 leading-relaxed">
                                  <p><span className="font-bold">{t('checkout.step', { n: 1 })}</span> {t('checkout.step1')}</p>
                                  <p><span className="font-bold">{t('checkout.step', { n: 2 })}</span> {t('checkout.step2')} <span className="whitespace-nowrap">Zalo<SiteImage src="/Icon_of_Zalo.svg.webp" alt="Zalo" width={16} height={16} className="inline-block w-4 h-4 ml-1 translate-y-[-1px]" /></span>.</p>
                                  <p><span className="font-bold">{t('checkout.step', { n: 3 })}</span> {t('checkout.step3')}</p>
                                </div>
                              </div>

                            </div>

                            {/* Cảnh báo */}
                            <div className="mt-6 pt-6 text-center flex flex-col items-center justify-center" style={{ borderTop: '1px solid #D4D4D4' }}>
                              <p className="text-[11px] text-[#DC2626] italic mb-4 font-medium text-center">
                                {t('checkout.transferWarning')}
                              </p>
                              <div className="flex items-center gap-2 opacity-80">
                                <Logo variant="dark" size="inherit" className="text-[16px] sm:text-[18px]" />
                                <span className="text-[10px] sm:text-[11px] uppercase tracking-normal font-semibold text-[#6B6B6B] translate-y-[2px] sm:translate-y-[2.5px]">{t('checkout.thanks')}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ─── Right: Order summary ─── */}
            <div>
              <div className="sticky top-24 p-4 sm:p-6" style={{ border: '1px solid #E5E5E5' }}>
                <h2 className="text-[11px] sm:text-xs uppercase tracking-normal font-medium text-[#111] mb-6">{t('checkout.yourOrder')}</h2>

                {/* Items */}
                <div className="space-y-0 mb-6">
                  {items.map((item) => (
                    <div key={`${item.product}-${item.size}`} className="flex gap-3 py-4" style={{ borderBottom: '1px solid #F0F0F0' }}>
                      <SiteImage src={item.image} alt={item.name} width={56} height={56} className="w-14 h-14 object-cover bg-[#F5F5F5] flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] sm:text-xs font-semibold uppercase text-[#111] truncate">{item.name}</p>
                        {sizeText(item.size) && <p className="text-[11px] sm:text-xs text-[#6B6B6B] mt-0.5">{sizeText(item.size, 'Size: ')}</p>}
                        <div className="flex items-center justify-between mt-2">
                          <p className="text-[11px] sm:text-xs font-semibold text-[#111]">{formatVND(item.price)}</p>
                          <div className="flex items-center gap-2">
                            {/* Quantity */}
                            <div className="flex items-center">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.product, item.size, item.color, item.qty - 1)}
                                disabled={item.qty <= 1}
                                className="w-6 h-6 flex items-center justify-center text-[11px] sm:text-xs text-[#111] hover:bg-[#F5F5F5] transition-colors disabled:opacity-30"
                                style={{ border: '1px solid #E5E5E5' }}
                              >
                                −
                              </button>
                              <span className="w-6 h-6 flex items-center justify-center text-[11px] sm:text-xs font-medium text-[#111]" style={{ borderTop: '1px solid #E5E5E5', borderBottom: '1px solid #E5E5E5' }}>
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (item.qty >= (item.stock ?? 99)) {
                                    toast.error(t('checkout.onlyLeft', { n: item.stock ?? 99 }));
                                    return;
                                  }
                                  updateQuantity(item.product, item.size, item.color, item.qty + 1);
                                }}
                                disabled={item.qty >= (item.stock ?? 99)}
                                className="w-6 h-6 flex items-center justify-center text-[11px] sm:text-xs text-[#111] hover:bg-[#F5F5F5] transition-colors disabled:opacity-30"
                                style={{ border: '1px solid #E5E5E5' }}
                              >
                                +
                              </button>
                            </div>
                            {/* Delete */}
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.product, item.size, item.color, item.name)}
                              className="text-[#6B6B6B] hover:text-[#DC2626] transition-colors ml-1"
                            >
                              <span className="text-[10px] uppercase font-medium tracking-normal underline underline-offset-2">{t('checkout.remove')}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Gợi ý phối cùng (tối đa 3, thêm ngay tại chỗ) */}
                <CartRecommendations placement="checkout" />

                {/* Coupon */}
                <div className="mb-6">
                  <CouponInput />
                </div>

                {/* Price breakdown */}
                <div className="space-y-3 text-[11px] sm:text-sm pt-5" style={{ borderTop: '1px solid #E5E5E5' }}>
                  <div className="flex justify-between">
                    <span className="text-[10px] sm:text-xs uppercase tracking-normal text-[#6B6B6B]">{t('checkout.subtotal')}</span>
                    <span className="text-[11px] sm:text-xs text-[#111]">{formatVND(itemsPrice)}</span>
                  </div>
                  <DiscountRows pricing={pricing} coupon={coupon} />
                  <div className="flex justify-between pb-4" style={{ borderBottom: '1px solid #E5E5E5' }}>
                    <span className="text-[10px] sm:text-xs uppercase tracking-normal text-[#6B6B6B]">{t('checkout.shipping')}</span>
                    <span className="text-[11px] sm:text-xs font-medium text-[#111]">{shippingPrice === 0 ? t('checkout.shippingContact') : formatVND(shippingPrice)}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-[10px] sm:text-xs uppercase tracking-normal text-[#6B6B6B]">{t('checkout.total')}</span>
                    <span className="text-[12px] sm:text-base font-bold text-[#111]">{formatVND(totalPrice)}</span>
                  </div>
                </div>

                {/* xác minh người thật (Cloudflare Turnstile) */}
                <Turnstile ref={turnstileRef} action="checkout" onToken={onHumanToken} error={humanError} className="mt-6" />

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 sm:py-4 bg-[#111] text-white text-[10px] sm:text-xs uppercase tracking-normal font-medium hover:bg-[#333] disabled:opacity-50 transition-colors duration-150 mt-6"
                >
                  {isLoading ? t('checkout.processing') : t('checkout.placeOrder')}
                </button>

                <Link
                  href="/shop"
                  className="flex items-center justify-center gap-2 w-full py-3 text-[10px] sm:text-xs uppercase tracking-normal text-[#111] hover:bg-[#F5F5F5] transition-colors duration-150 mt-3"
                  style={{ border: '1px solid #111' }}
                >
                  <ArrowLeft size={14} strokeWidth={1.5} />
                  {t('checkout.addMore')}
                </Link>
              </div>
            </div>
          </div>
        </form>

        {/* COD Notice Modal */}
        <AnimatePresence>
          {showCodModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white max-w-sm w-full p-6 text-center shadow-xl rounded-none"
                style={{ borderTop: '2px solid #111' }}
              >
                <div className="flex justify-center mb-2 text-[#111]">
                </div>
                <h3 className="text-[11px] sm:text-xs uppercase tracking-normal font-bold text-[#111] mb-3">
                  {t('checkout.noteTitle')}
                </h3>
                <p className="text-[11px] sm:text-sm text-[#6B6B6B] mb-6 leading-[1.8] max-w-[280px] mx-auto text-center px-2">
                  {form.paymentMethod === 'cod' && t('checkout.noteCod')}
                  {t('checkout.noteZaloBefore')} <span className="whitespace-nowrap">Zalo
                  <SiteImage src="/Icon_of_Zalo.svg.webp" alt="Zalo" width={16} height={16} className="inline-block w-4 h-4 ml-1 translate-y-[-1px]" /></span> {t('checkout.noteZaloAfter')}
                </p>
                <div className="flex items-center justify-center gap-2 opacity-80 mb-6 pt-5" style={{ borderTop: '1px solid #E5E5E5' }}>
                  <Logo variant="dark" size="inherit" className="text-[16px] sm:text-[18px]" />
                  <span className="text-[10px] sm:text-[11px] uppercase tracking-normal font-semibold text-[#6B6B6B] translate-y-[2px] sm:translate-y-[2.5px]">{t('checkout.thanks')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCodModal(false)}
                  className="w-full py-3 bg-[#111] text-white text-[10px] sm:text-[11px] uppercase tracking-normal font-medium hover:bg-[#333] transition-colors"
                >
                  {t('checkout.gotIt')}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Guest Success Modal */}
        <Modal isOpen={!!guestOrderSuccess} onClose={() => {}} size="lg">
          {guestOrderSuccess && (
            <div className="p-4 sm:p-6 text-center max-h-[90vh] overflow-y-auto custom-scrollbar">
              <div className="flex justify-center mb-5 sm:mb-6">
                <Logo variant="dark" size="lg" />
              </div>
              <h2 className="text-[11px] sm:text-xl font-bold uppercase tracking-normal text-[#111] mb-2">{t('checkout.thankYou')}</h2>
              <p className="text-[#666] text-[11px] sm:text-sm mb-2">{t('checkout.orderCode')} <strong className="text-black">{guestOrderSuccess.orderCode}</strong></p>
              {/* Khách vãng lai không có trang tài khoản → chỉ cách tra cứu lại đơn bằng mã + SĐT */}
              <p className="text-[#666] text-[11px] sm:text-xs mb-5 sm:mb-6">
                {t('track.save')}{' '}
                <Link href={`/track-order?code=${encodeURIComponent(guestOrderSuccess.orderCode)}`} className="underline text-black">{t('track.link')}</Link>
              </p>
              
              <div className="bg-gray-50 p-3 sm:p-4 rounded-lg text-left mb-5 sm:mb-6 space-y-4">
                <div>
                  <h3 className="font-bold text-[11px] sm:text-xs uppercase text-gray-500 mb-2">{t('checkout.shippingInfo')}</h3>
                  <p className="text-[11px] sm:text-sm"><strong>{t('checkout.recipient')}</strong> {guestOrderSuccess.shippingInfo.fullName}</p>
                  <p className="text-[11px] sm:text-sm"><strong>{t('checkout.phoneLabel')}</strong> {guestOrderSuccess.shippingInfo.phone}</p>
                  <p className="text-[11px] sm:text-sm"><strong>{t('checkout.addressLabel')}</strong> {guestOrderSuccess.shippingInfo.address}</p>
                  {guestOrderSuccess.shippingInfo.note && (
                    <p className="text-[11px] sm:text-sm"><strong>{t('checkout.noteLabel')}</strong> {guestOrderSuccess.shippingInfo.note}</p>
                  )}
                </div>
                <div className="border-t border-gray-200 pt-4">
                  <h3 className="font-bold text-[11px] sm:text-xs uppercase text-gray-500 mb-2">{t('checkout.orderedItems', { n: guestOrderSuccess.items.length })}</h3>
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                    {guestOrderSuccess.items.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2.5 sm:gap-3 bg-white p-2.5 rounded-lg border border-gray-100 shadow-sm">
                        <div className="w-12 h-14 sm:w-14 sm:h-16 bg-gray-50 rounded overflow-hidden flex-shrink-0 border border-gray-100">
                          <SiteImage src={item.image || '/placeholder.png'} alt={item.name} width={56} height={64} className="w-full h-full object-cover object-top" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 text-[11px] sm:text-[13px] leading-snug pr-1">{item.name}</h4>
                          <div className="flex flex-wrap items-center justify-between gap-y-1 mt-1.5 sm:mt-2">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                              {sizeText(item.size) && <p className="text-gray-500 text-[10px] sm:text-[11px]">Size: <span className="font-medium text-gray-900">{item.size}</span></p>}
                              <p className="text-gray-500 text-[10px] sm:text-[11px]">SL: <span className="font-medium text-gray-900">{item.qty}</span></p>
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-gray-900 text-[11px] sm:text-[13px]">{formatVND(item.price * item.qty)}</span>
                              {item.qty > 1 && (
                                <span className="text-[10px] text-gray-400 font-medium block">{formatVND(item.price)}{t('checkout.perUnit')}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              <button
                onClick={() => router.push('/shop')}
                className="w-full bg-black text-white py-3 rounded-md text-[11px] sm:text-sm font-bold uppercase tracking-normal hover:bg-gray-800 transition-colors"
              >
                {t('checkout.continueShopping')}
              </button>
            </div>
          )}
        </Modal>

      </div>
    </div>
  );
};

export default CheckoutPage;
