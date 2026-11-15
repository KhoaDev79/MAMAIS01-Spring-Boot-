"use client";
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';;
import axios from 'axios';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Trash2, ArrowLeft, Banknote, Building2, AlertTriangle, Info } from 'lucide-react';
import { createOrderAPI } from '@/api/orderApi';
import useCart from '@/hooks/useCart';
import useAuthStore from '@/store/useAuthStore';
import CouponInput from '@/components/CouponInput';
import Logo from '@/components/ui/Logo';
import Modal from '@/components/ui/Modal';
import { formatVND } from '@/utils/formatCurrency';
import { PAYMENT_METHODS } from '@/utils/constants';
import { track } from '@/lib/tracking/tracker';
import { useHasMounted } from '@/hooks/useHasMounted';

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
  const { items, coupon, discountAmount, itemsPrice, shippingPrice, totalPrice, clearCart, updateQuantity, removeFromCart } = useCart();
  const { user, fetchMe } = useAuthStore();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const isOrderPlacedRef = useRef(false);
  // A1: 1 khóa cho lần đặt hàng này — gửi lại (bấm 2 lần / mạng chập chờn) thì server trả đúng đơn đã tạo
  const idempotencyKeyRef = useRef(null);
  const [showCodModal, setShowCodModal] = useState(false);
  const [guestOrderSuccess, setGuestOrderSuccess] = useState(null);

  const defaultAddress = user?.addresses?.find(a => a.isDefault) || user?.addresses?.[0] || {};
  const [form, setForm] = useState({
    fullName: defaultAddress.fullName || user?.name || '',
    email: user?.email || '',
    phone: defaultAddress.phone || user?.phone || '',
    street: defaultAddress.street || '',
    ward: defaultAddress.ward || '',
    district: defaultAddress.district || '',
    province: defaultAddress.province || '',
    note: '',
    paymentMethod: 'cod',
  });

  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [wards, setWards] = useState([]);

  const [provinceCode, setProvinceCode] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [wardCode, setWardCode] = useState('');

  useEffect(() => {
    document.title = 'Thanh toán — MAMAIS01';
  }, []);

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

  useEffect(() => {
    // Fetch provinces
    axios.get('https://provinces.open-api.vn/api/p/').then((res) => {
      setProvinces(res.data);
      if (defaultAddress.province) {
        const p = res.data.find(x => x.name === defaultAddress.province);
        if (p) {
          setProvinceCode(p.code);
          axios.get(`https://provinces.open-api.vn/api/p/${p.code}?depth=2`).then((res2) => {
            setDistricts(res2.data.districts || []);
            if (defaultAddress.district) {
              const d = res2.data.districts.find(x => x.name === defaultAddress.district);
              if (d) {
                setDistrictCode(d.code);
                axios.get(`https://provinces.open-api.vn/api/d/${d.code}?depth=2`).then((res3) => {
                  setWards(res3.data.wards || []);
                  if (defaultAddress.ward) {
                    const w = res3.data.wards.find(x => x.name === defaultAddress.ward);
                    if (w) setWardCode(w.code);
                  }
                });
              }
            }
          });
        }
      }
    }).catch(err => console.warn(err?.message || err));
  }, [defaultAddress.province, defaultAddress.district, defaultAddress.ward]);

  const handleProvinceChange = (e) => {
    const code = e.target.value;
    const name = e.target.options[e.target.selectedIndex].text;
    setProvinceCode(code);
    setDistrictCode('');
    setWardCode('');
    setForm((f) => ({ ...f, province: name, district: '', ward: '' }));

    setDistricts([]);
    setWards([]);
    if (code) {
      axios.get(`https://provinces.open-api.vn/api/p/${code}?depth=2`).then((res) => {
        setDistricts(res.data.districts || []);
      });
    }
  };

  const handleDistrictChange = (e) => {
    const code = e.target.value;
    const name = e.target.options[e.target.selectedIndex].text;
    setDistrictCode(code);
    setWardCode('');
    setForm((f) => ({ ...f, district: name, ward: '' }));

    setWards([]);
    if (code) {
      axios.get(`https://provinces.open-api.vn/api/d/${code}?depth=2`).then((res) => {
        setWards(res.data.wards || []);
      });
    }
  };

  const handleWardChange = (e) => {
    const code = e.target.value;
    const name = e.target.options[e.target.selectedIndex].text;
    setWardCode(code);
    setForm((f) => ({ ...f, ward: name }));
  };

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    if (e.target.name === 'paymentMethod' && e.target.value === 'cod') {
      setShowCodModal(true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const requiredFields = [
      { key: 'fullName', label: 'Họ tên', name: 'fullName' },
      { key: 'phone', label: 'Số điện thoại', name: 'phone' },
      { key: 'street', label: 'Địa chỉ', name: 'street' },
      { key: 'province', label: 'Tỉnh/Thành phố', name: 'province' },
      { key: 'district', label: 'Quận/Huyện', name: 'district' },
      { key: 'ward', label: 'Phường/Xã', name: 'ward' },
    ];

    for (const field of requiredFields) {
      if (!form[field.key]) {
        toast.error(`Vui lòng chọn/nhập ${field.label}`);
        const el = document.querySelector(`[name="${field.name}"]`);
        if (el) el.focus();
        return;
      }
    }

    const noteDigitsCount = (form.note || '').replace(/\D/g, '').length;
    if (!form.note || form.note.trim() === '' || noteDigitsCount < 10) {
      setShowCodModal(true);
      const el = document.querySelector(`[name="note"]`);
      if (el) el.focus();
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
          district: form.district,
          province: form.province,
          note: form.note,
        },
        paymentMethod: form.paymentMethod,
        couponCode: coupon?.code || '',
      }, idempotencyKeyRef.current);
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
      const isGuestCheckout = !user || (typeof document !== 'undefined' && document.cookie.includes('guestMode=true'));

      if (!isGuestCheckout && user) {
        await fetchMe();
      }
      toast.success('Đặt hàng thành công!');
      
      if (isGuestCheckout) {
        setGuestOrderSuccess({
          orderCode: data.order._id.toString().slice(-8).toUpperCase(),
          items: orderItems,
          totalPrice,
          shippingPrice,
          discountAmount,
          shippingInfo: {
            fullName: form.fullName,
            email: form.email,
            phone: form.phone,
            address: `${form.street}, ${form.ward}, ${form.district}, ${form.province}`,
            note: form.note
          }
        });
      } else {
        router.push(`/account/orders/${data.order._id}`);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Đặt hàng thất bại');
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass = "w-full bg-transparent border-0 border-b border-[#E5E5E5] rounded-none px-0 py-2 text-sm text-[#111] placeholder-[#6B6B6B] focus:outline-none focus:border-[#111] focus:ring-0 transition-colors";
  const selectClass = "w-full bg-transparent border-0 border-b border-[#E5E5E5] rounded-none px-0 py-2 text-sm text-[#111] focus:outline-none focus:border-[#111] focus:ring-0 appearance-none cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
  const labelClass = "block text-[10px] uppercase tracking-normal font-semibold text-[#6B6B6B] mb-1";

  return (
    <div className="pt-24 pb-16 md:pb-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-xl font-semibold tracking-tight text-[#111] mb-10 text-center">CHECKOUT</h1>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* ─── Left: Shipping + Payment ─── */}
            <div className="lg:col-span-2 space-y-0">
              {/* Shipping info */}
              <div className="pb-8 mb-8" style={{ borderBottom: '1px solid #E5E5E5' }}>
                <h2 className="text-xs uppercase tracking-normal font-medium text-[#111] mb-6">ĐỊA CHỈ GIAO HÀNG</h2>
                <div className="grid grid-cols-2 gap-x-8 gap-y-5">
                  <div>
                    <label className={labelClass}>Họ tên <span className="text-[#DC2626]">*</span></label>
                    <input name="fullName" value={form.fullName} onChange={handleChange} className={inputClass} placeholder="Nguyễn Văn A" />
                  </div>
                  <div>
                    <label className={labelClass}>Số điện thoại <span className="text-[#DC2626]">*</span></label>
                    <input name="phone" value={form.phone} onChange={handleChange} className={inputClass} placeholder="0901234567" />
                  </div>
                  <div className="col-span-2">
                    <label className={labelClass}>Email <span className="text-[#DC2626]">*</span></label>
                    <input type="email" name="email" value={form.email} onChange={handleChange} className={inputClass} placeholder="example@gmail.com" />
                  </div>
                  <div className="col-span-2">
                    <label className={labelClass}>Địa chỉ <span className="text-[#DC2626]">*</span></label>
                    <input name="street" value={form.street} onChange={handleChange} className={inputClass} placeholder="Số nhà, tên đường" />
                  </div>

                  <div className="col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-5">
                    <div className="relative">
                      <label className={labelClass}>Tỉnh/Thành phố <span className="text-[#DC2626]">*</span></label>
                      <select name="province" value={provinceCode} onChange={handleProvinceChange} className={selectClass}>
                        <option value="">Chọn Tỉnh/TP</option>
                        {provinces.map(p => (
                          <option key={p.code} value={p.code}>{p.name}</option>
                        ))}
                      </select>
                      <ChevronDown size={14} className="absolute right-0 top-7 text-[#6B6B6B] pointer-events-none" />
                    </div>
                    <div className="relative">
                      <label className={labelClass}>Quận/Huyện <span className="text-[#DC2626]">*</span></label>
                      <select name="district" value={districtCode} onChange={handleDistrictChange} disabled={!provinceCode} className={selectClass}>
                        <option value="">Chọn Quận/Huyện</option>
                        {districts.map(d => (
                          <option key={d.code} value={d.code}>{d.name}</option>
                        ))}
                      </select>
                      <ChevronDown size={14} className="absolute right-0 top-7 text-[#6B6B6B] pointer-events-none" />
                    </div>
                    <div className="relative col-span-2 sm:col-span-1">
                      <label className={labelClass}>Phường/Xã <span className="text-[#DC2626]">*</span></label>
                      <select name="ward" value={wardCode} onChange={handleWardChange} disabled={!districtCode} className={selectClass}>
                        <option value="">Chọn Phường/Xã</option>
                        {wards.map(w => (
                          <option key={w.code} value={w.code}>{w.name}</option>
                        ))}
                      </select>
                      <ChevronDown size={14} className="absolute right-0 top-7 text-[#6B6B6B] pointer-events-none" />
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label className={labelClass}>Ghi chú</label>
                    <textarea name="note" value={form.note} onChange={handleChange} rows={2} className={`${inputClass} resize-none`} placeholder="Ghi chú cho người giao hàng..." />
                  </div>
                </div>
              </div>

              {/* Payment method */}
              <div className="pb-8">
                <h2 className="text-xs uppercase tracking-normal font-medium text-[#111] mb-6">PHƯƠNG THỨC THANH TOÁN</h2>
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
                          <span className="text-sm text-[#111]">{method.label}</span>
                        </label>

                        {isSelected && method.value === 'bank_transfer' && (
                          <div className="p-6 mt-3 bg-white" style={{ border: '1px solid #E5E5E5' }}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                              {/* Cột 1: QR Thanh toán */}
                              <div>
                                <h3 className="text-[11px] uppercase tracking-normal font-medium text-[#111] mb-4 pb-3" style={{ borderBottom: '1px solid #E5E5E5' }}>
                                  QUÉT MÃ THANH TOÁN
                                </h3>
                                <div className="bg-white p-2 w-fit mb-5" style={{ border: '1px solid #E5E5E5' }}>
                                  <img
                                    src={`https://vietqr.app/img?acc=1024460156&bank=Vietcombank&holder=TRAN+NAM+MINH+KHOA&template=compact&showinfo=false&amount=${totalPrice}&addInfo=${encodeURIComponent(items.length > 0 ? items[0].name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D') : 'THANH TOAN')}`}
                                    alt="VietQR Payment"
                                    className="w-32 h-32 object-contain"
                                  />
                                </div>
                                <div className="text-[13px] text-[#111] space-y-2 w-full">
                                  <p className="flex justify-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">Ngân hàng:</span>
                                    <span className="font-medium">Vietcombank</span>
                                  </p>
                                  <p className="flex justify-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">STK:</span>
                                    <span className="font-medium">1024460156</span>
                                  </p>
                                  <p className="flex justify-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">Chủ TK:</span>
                                    <span className="font-medium">TRAN NAM MINH KHOA</span>
                                  </p>
                                  <p className="flex justify-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">Số tiền:</span>
                                    <span className="font-bold">{formatVND(totalPrice)}</span>
                                  </p>
                                  <p className="flex items-start gap-2">
                                    <span className="text-[#6B6B6B] min-w-[75px]">Nội dung:</span>
                                    <span className="font-bold break-words">{items.length > 0 ? items[0].name : 'THANH TOAN'}</span>
                                  </p>
                                </div>
                              </div>

                              {/* Cột 2: Xác nhận đơn hàng */}
                              <div>
                                <h3 className="text-[11px] uppercase tracking-normal font-medium text-[#111] mb-4 pb-3" style={{ borderBottom: '1px solid #E5E5E5' }}>
                                  XÁC NHẬN ĐƠN HÀNG
                                </h3>
                                <div className="bg-white p-2 w-fit mb-5" style={{ border: '1px solid #E5E5E5' }}>
                                  <img
                                    src="https://res.cloudinary.com/bziesgty/image/upload/v1783027193/z8001581559973_bf2ae33c6d3df7b5ec185bfe5dc13402_pwmybn.jpg"
                                    alt="Zalo QR"
                                    className="w-32 h-32 object-contain"
                                  />
                                </div>
                                <div className="text-[13px] text-[#111] space-y-2 leading-relaxed">
                                  <p><span className="font-bold">Bước 1:</span> Chụp ảnh màn hình giao dịch thành công.</p>
                                  <p><span className="font-bold">Bước 2:</span> Truy cập vào app <span className="whitespace-nowrap">Zalo<img src="/Icon_of_Zalo.svg.webp" alt="Zalo" className="inline-block w-4 h-4 ml-1 translate-y-[-1px]" /></span>.</p>
                                  <p><span className="font-bold">Bước 3:</span> Chọn chức năng quét mã QR và quét mã này để gửi ảnh cho mình xác nhận nha.</p>
                                </div>
                              </div>

                            </div>

                            {/* Cảnh báo */}
                            <div className="mt-6 pt-6 text-center flex flex-col items-center justify-center" style={{ borderTop: '1px solid #D4D4D4' }}>
                              <p className="text-[11px] text-[#DC2626] italic mb-4 font-medium text-center">
                                Mọi trường hợp chuyển khoản sai hoặc không đúng thông tin sẽ không được xác nhận. Mong anh/chị thông cảm ạ.
                              </p>
                              <div className="flex items-center gap-2 opacity-80">
                                <Logo variant="dark" size="sm" />
                                <span className="text-[10px] uppercase tracking-normal font-bold text-[#6B6B6B] mt-1">xin cảm ơn!</span>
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
              <div className="sticky top-24 p-6" style={{ border: '1px solid #E5E5E5' }}>
                <h2 className="text-xs uppercase tracking-normal font-medium text-[#111] mb-6">ĐƠN HÀNG CỦA BẠN</h2>

                {/* Items */}
                <div className="space-y-0 mb-6">
                  {items.map((item) => (
                    <div key={`${item.product}-${item.size}`} className="flex gap-3 py-4" style={{ borderBottom: '1px solid #F0F0F0' }}>
                      <img src={item.image} alt={item.name} className="w-14 h-14 object-cover bg-[#F5F5F5] flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold uppercase text-[#111] truncate">{item.name}</p>
                        <p className="text-xs text-[#6B6B6B] mt-0.5">Size: {item.size}</p>
                        <div className="flex items-center justify-between mt-2">
                          <p className="text-xs font-semibold text-[#111]">{formatVND(item.price)}</p>
                          <div className="flex items-center gap-2">
                            {/* Quantity */}
                            <div className="flex items-center">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.product, item.size, item.color, item.qty - 1)}
                                disabled={item.qty <= 1}
                                className="w-6 h-6 flex items-center justify-center text-xs text-[#111] hover:bg-[#F5F5F5] transition-colors disabled:opacity-30"
                                style={{ border: '1px solid #E5E5E5' }}
                              >
                                −
                              </button>
                              <span className="w-6 h-6 flex items-center justify-center text-xs font-medium text-[#111]" style={{ borderTop: '1px solid #E5E5E5', borderBottom: '1px solid #E5E5E5' }}>
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (item.qty >= (item.stock || 99)) {
                                    toast.error(`Chỉ còn ${item.stock || 99} sản phẩm`);
                                    return;
                                  }
                                  updateQuantity(item.product, item.size, item.color, item.qty + 1);
                                }}
                                disabled={item.qty >= (item.stock || 99)}
                                className="w-6 h-6 flex items-center justify-center text-xs text-[#111] hover:bg-[#F5F5F5] transition-colors disabled:opacity-30"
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
                              <span className="text-[10px] uppercase font-medium tracking-normal underline underline-offset-2">REMOVE</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coupon */}
                <div className="mb-6">
                  <CouponInput />
                </div>

                {/* Price breakdown */}
                <div className="space-y-3 text-sm pt-5" style={{ borderTop: '1px solid #E5E5E5' }}>
                  <div className="flex justify-between">
                    <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Tạm tính</span>
                    <span className="text-xs text-[#111]">{formatVND(itemsPrice)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Giảm giá</span>
                      <span className="text-xs text-[#111]">-{formatVND(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pb-4" style={{ borderBottom: '1px solid #E5E5E5' }}>
                    <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Phí ship</span>
                    <span className="text-xs font-medium text-[#111]">{shippingPrice === 0 ? 'LIÊN HỆ' : formatVND(shippingPrice)}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-xs uppercase tracking-normal text-[#6B6B6B]">Tổng cộng</span>
                    <span className="text-base font-bold text-[#111]">{formatVND(totalPrice)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-4 bg-[#111] text-white text-xs uppercase tracking-normal font-medium hover:bg-[#333] disabled:opacity-50 transition-colors duration-150 mt-6"
                >
                  {isLoading ? 'ĐANG XỬ LÝ...' : 'ĐẶT HÀNG NGAY'}
                </button>

                <Link
                  href="/shop"
                  className="flex items-center justify-center gap-2 w-full py-3 text-xs uppercase tracking-normal text-[#111] hover:bg-[#F5F5F5] transition-colors duration-150 mt-3"
                  style={{ border: '1px solid #111' }}
                >
                  <ArrowLeft size={14} strokeWidth={1.5} />
                  THÊM SẢN PHẨM KHÁC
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
                <h3 className="text-xs uppercase tracking-normal font-bold text-[#111] mb-3">
                  Lưu ý
                </h3>
                <p className="text-sm text-[#6B6B6B] mb-6 leading-[1.8] max-w-[280px] mx-auto text-center px-2">
                  {form.paymentMethod === 'cod' && 'Bạn đang chọn thanh toán khi nhận hàng (COD). '}
                  Vui lòng để lại số <span className="whitespace-nowrap">Zalo
                  <img src="/Icon_of_Zalo.svg.webp" alt="Zalo" className="inline-block w-4 h-4 ml-1 translate-y-[-1px]" /></span> trong phần ghi chú để mình liên hệ xác nhận đơn hàng nhaaa!
                </p>
                <div className="flex items-center justify-center gap-2 opacity-80 mb-6 pt-5" style={{ borderTop: '1px solid #E5E5E5' }}>
                  <Logo variant="dark" size="sm" />
                  <span className="text-[10px] uppercase tracking-normal font-bold text-[#6B6B6B] mt-1">xin cảm ơn!</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCodModal(false)}
                  className="w-full py-3 bg-[#111] text-white text-xs uppercase tracking-normal font-bold hover:bg-[#333] transition-colors"
                >
                  Đã hiểu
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
              <h2 className="text-lg sm:text-xl font-bold uppercase tracking-normal text-[#111] mb-2">Cảm ơn bạn đã đặt hàng!</h2>
              <p className="text-[#666] text-xs sm:text-sm mb-5 sm:mb-6">Mã đơn hàng: <strong className="text-black">#{guestOrderSuccess.orderCode}</strong></p>
              
              <div className="bg-gray-50 p-3 sm:p-4 rounded-lg text-left mb-5 sm:mb-6 space-y-4">
                <div>
                  <h3 className="font-bold text-xs uppercase text-gray-500 mb-2">Thông tin nhận hàng</h3>
                  <p className="text-sm"><strong>Người nhận:</strong> {guestOrderSuccess.shippingInfo.fullName}</p>
                  <p className="text-sm"><strong>Số điện thoại:</strong> {guestOrderSuccess.shippingInfo.phone}</p>
                  <p className="text-sm"><strong>Địa chỉ:</strong> {guestOrderSuccess.shippingInfo.address}</p>
                  {guestOrderSuccess.shippingInfo.note && (
                    <p className="text-sm"><strong>Ghi chú:</strong> {guestOrderSuccess.shippingInfo.note}</p>
                  )}
                </div>
                <div className="border-t border-gray-200 pt-4">
                  <h3 className="font-bold text-xs uppercase text-gray-500 mb-2">Sản phẩm đã đặt ({guestOrderSuccess.items.length})</h3>
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                    {guestOrderSuccess.items.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2.5 sm:gap-3 bg-white p-2.5 rounded-lg border border-gray-100 shadow-sm">
                        <div className="w-12 h-14 sm:w-14 sm:h-16 bg-gray-50 rounded overflow-hidden flex-shrink-0 border border-gray-100">
                          <img src={item.image || '/placeholder.png'} alt={item.name} className="w-full h-full object-cover object-top" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 text-[12px] sm:text-[13px] leading-snug pr-1">{item.name}</h4>
                          <div className="flex flex-wrap items-center justify-between gap-y-1 mt-1.5 sm:mt-2">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                              <p className="text-gray-500 text-[10px] sm:text-[11px]">Size: <span className="font-medium text-gray-900">{item.size}</span></p>
                              <p className="text-gray-500 text-[10px] sm:text-[11px]">SL: <span className="font-medium text-gray-900">{item.qty}</span></p>
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-gray-900 text-[12px] sm:text-[13px]">{formatVND(item.price * item.qty)}</span>
                              {item.qty > 1 && (
                                <span className="text-[10px] text-gray-400 font-medium block">{formatVND(item.price)}/sp</span>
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
                className="w-full bg-black text-white py-3 rounded-md text-sm font-bold uppercase tracking-normal hover:bg-gray-800 transition-colors"
              >
                Tiếp tục mua hàng
              </button>
            </div>
          )}
        </Modal>

      </div>
    </div>
  );
};

export default CheckoutPage;
