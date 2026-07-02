"use client";
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';;
import axios from 'axios';
import toast from 'react-hot-toast';
import { ChevronDown, Trash2, ArrowLeft, Banknote, Building2 } from 'lucide-react';
import { createOrderAPI } from '@/api/orderApi';
import useCart from '@/hooks/useCart';
import useAuthStore from '@/store/useAuthStore';
import CouponInput from '@/components/CouponInput';
import { formatVND } from '@/utils/formatCurrency';
import { PAYMENT_METHODS } from '@/utils/constants';

const PAYMENT_ICONS = {
  cod: Banknote,
  bank_transfer: Building2,
};

const CheckoutPage = () => {
  const { items, coupon, discountAmount, itemsPrice, shippingPrice, totalPrice, clearCart, updateQuantity, removeFromCart } = useCart();
  const { user } = useAuthStore();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isOrderPlaced, setIsOrderPlaced] = useState(false);

  const [form, setForm] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    ward: '',
    district: '',
    province: '',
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
    if (items.length === 0 && !isOrderPlaced) router.push('/shop');

    // Fetch provinces
    axios.get('https://provinces.open-api.vn/api/p/').then((res) => {
      setProvinces(res.data);
    }).catch(err => console.error(err));
  }, [items, router]);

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

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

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

    const orderItems = items.map((item) => ({
      product: item.product,
      name: item.name,
      image: item.image,
      price: item.price,
      size: item.size,
      color: item.color,
      colorName: item.colorName,
      qty: item.qty,
    }));

    setIsLoading(true);
    try {
      const { data } = await createOrderAPI({
        items: orderItems,
        shippingInfo: {
          fullName: form.fullName,
          phone: form.phone,
          street: form.street,
          ward: form.ward,
          district: form.district,
          province: form.province,
          note: form.note,
        },
        paymentMethod: form.paymentMethod,
        couponCode: coupon?.code || '',
      });

      setIsOrderPlaced(true);
      clearCart();
      toast.success('Đặt hàng thành công!');
      router.push(`/orders/${data.order._id}`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Đặt hàng thất bại');
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass = "w-full bg-transparent border-0 border-b border-[#E5E5E5] rounded-none px-0 py-2 text-sm text-[#111] placeholder-[#6B6B6B] focus:outline-none focus:border-[#111] focus:ring-0 transition-colors";
  const selectClass = "w-full bg-transparent border-0 border-b border-[#E5E5E5] rounded-none px-0 py-2 text-sm text-[#111] focus:outline-none focus:border-[#111] focus:ring-0 appearance-none cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
  const labelClass = "block text-[10px] uppercase tracking-widest text-[#6B6B6B] mb-1";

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
                <h2 className="text-xs uppercase tracking-widest font-medium text-[#111] mb-6">ĐỊA CHỈ GIAO HÀNG</h2>
                <div className="grid grid-cols-2 gap-x-8 gap-y-5">
                  <div>
                    <label className={labelClass}>Họ tên *</label>
                    <input name="fullName" value={form.fullName} onChange={handleChange} className={inputClass} placeholder="Nguyễn Văn A" />
                  </div>
                  <div>
                    <label className={labelClass}>Số điện thoại *</label>
                    <input name="phone" value={form.phone} onChange={handleChange} className={inputClass} placeholder="0901234567" />
                  </div>
                  <div className="col-span-2">
                    <label className={labelClass}>Địa chỉ *</label>
                    <input name="street" value={form.street} onChange={handleChange} className={inputClass} placeholder="Số nhà, tên đường" />
                  </div>

                  <div className="col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-5">
                    <div className="relative">
                      <label className={labelClass}>Tỉnh/Thành phố *</label>
                      <select name="province" value={provinceCode} onChange={handleProvinceChange} className={selectClass}>
                        <option value="">Chọn Tỉnh/TP</option>
                        {provinces.map(p => (
                          <option key={p.code} value={p.code}>{p.name}</option>
                        ))}
                      </select>
                      <ChevronDown size={14} className="absolute right-0 top-7 text-[#6B6B6B] pointer-events-none" />
                    </div>
                    <div className="relative">
                      <label className={labelClass}>Quận/Huyện *</label>
                      <select name="district" value={districtCode} onChange={handleDistrictChange} disabled={!provinceCode} className={selectClass}>
                        <option value="">Chọn Quận/Huyện</option>
                        {districts.map(d => (
                          <option key={d.code} value={d.code}>{d.name}</option>
                        ))}
                      </select>
                      <ChevronDown size={14} className="absolute right-0 top-7 text-[#6B6B6B] pointer-events-none" />
                    </div>
                    <div className="relative col-span-2 sm:col-span-1">
                      <label className={labelClass}>Phường/Xã *</label>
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
                <h2 className="text-xs uppercase tracking-widest font-medium text-[#111] mb-6">PHƯƠNG THỨC THANH TOÁN</h2>
                <div className="space-y-3">
                  {PAYMENT_METHODS.map((method) => {
                    const IconComponent = PAYMENT_ICONS[method.value] || Banknote;
                    const isSelected = form.paymentMethod === method.value;
                    return (
                      <label
                        key={method.value}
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
                        <IconComponent size={16} strokeWidth={1.5} className="text-[#6B6B6B] flex-shrink-0" />
                        <span className="text-sm text-[#111]">{method.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ─── Right: Order summary ─── */}
            <div>
              <div className="sticky top-24 p-6" style={{ border: '1px solid #E5E5E5' }}>
                <h2 className="text-xs uppercase tracking-widest font-medium text-[#111] mb-6">ĐƠN HÀNG CỦA BẠN</h2>

                {/* Items */}
                <div className="space-y-0 mb-6">
                  {items.map((item) => (
                    <div key={`${item.product}-${item.size}-${item.color}`} className="flex gap-3 py-4" style={{ borderBottom: '1px solid #F0F0F0' }}>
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
                              <Trash2 size={14} strokeWidth={1.5} />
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
                    <span className="text-xs uppercase tracking-widest text-[#6B6B6B]">Tạm tính</span>
                    <span className="text-xs text-[#111]">{formatVND(itemsPrice)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-xs uppercase tracking-widest text-[#6B6B6B]">Giảm giá</span>
                      <span className="text-xs text-[#111]">-{formatVND(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pb-4" style={{ borderBottom: '1px solid #E5E5E5' }}>
                    <span className="text-xs uppercase tracking-widest text-[#6B6B6B]">Phí ship</span>
                    <span className="text-xs font-medium text-[#111]">{shippingPrice === 0 ? 'LIÊN HỆ' : formatVND(shippingPrice)}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-xs uppercase tracking-widest text-[#6B6B6B]">Tổng cộng</span>
                    <span className="text-base font-bold text-[#111]">{formatVND(totalPrice)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-4 bg-[#111] text-white text-xs uppercase tracking-widest font-medium hover:bg-[#333] disabled:opacity-50 transition-colors duration-150 mt-6"
                >
                  {isLoading ? 'ĐANG XỬ LÝ...' : 'ĐẶT HÀNG NGAY'}
                </button>

                <Link
                  href="/shop"
                  className="flex items-center justify-center gap-2 w-full py-3 text-xs uppercase tracking-wider text-[#111] hover:bg-[#F5F5F5] transition-colors duration-150 mt-3"
                  style={{ border: '1px solid #111' }}
                >
                  <ArrowLeft size={14} strokeWidth={1.5} />
                  THÊM SẢN PHẨM KHÁC
                </Link>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CheckoutPage;
