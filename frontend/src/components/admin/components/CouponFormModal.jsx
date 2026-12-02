"use client";
import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import { createCouponAPI, updateCouponAPI } from '@/api/couponApi';
import { COUPON_TYPES } from '@/utils/constants';
import FieldError from '@/components/ui/FieldError';
import useFieldErrors from '@/hooks/useFieldErrors';

const defaultForm = {
  code: '', description: '', discountType: 'percent',
  discountValue: '', minOrderValue: '', maxDiscount: '',
  maxUses: '', perUserLimit: '1', expiresAt: '', isActive: true, // mặc định mỗi khách 1 lượt (C1)
};

const formFromCoupon = (coupon) => (coupon ? {
  code: coupon.code || '',
  description: coupon.description || '',
  discountType: coupon.discountType || 'percent',
  discountValue: coupon.discountValue || '',
  minOrderValue: coupon.minOrderValue || '',
  maxDiscount: coupon.maxDiscount || '',
  maxUses: coupon.maxUses || '',
  perUserLimit: coupon.perUserLimit ? String(coupon.perUserLimit) : '', // trống = không giới hạn
  expiresAt: coupon.expiresAt ? coupon.expiresAt.slice(0, 10) : '',
  isActive: coupon.isActive ?? true,
} : defaultForm);

const CouponFormModal = ({ isOpen, onClose, coupon, onSuccess }) => {
  const isEdit = !!coupon;
  const [form, setForm] = useState(() => formFromCoupon(coupon));
  const [isLoading, setIsLoading] = useState(false);
  const fe = useFieldErrors('coupon-form');

  // Mở modal / đổi coupon đang sửa → nạp lại form (điều chỉnh state ngay khi render, không cần effect)
  const [prev, setPrev] = useState({ coupon, isOpen });
  if (prev.coupon !== coupon || prev.isOpen !== isOpen) {
    setPrev({ coupon, isOpen });
    setForm(formFromCoupon(coupon));
    fe.reset();
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
    fe.clear(name);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const value = Number(form.discountValue);
    const ok = fe.show({
      code: !form.code.trim() ? 'Vui lòng nhập mã coupon' : /^[A-Za-z0-9_-]+$/.test(form.code.trim()) ? '' : 'Mã chỉ gồm chữ, số, - và _',
      discountValue: !form.discountValue ? 'Vui lòng nhập giá trị giảm'
        : !(value > 0) ? 'Giá trị giảm phải lớn hơn 0'
        : form.discountType === 'percent' && value > 100 ? 'Phần trăm giảm tối đa 100%' : '',
      perUserLimit: form.perUserLimit === '' || /^[1-9]\d*$/.test(String(form.perUserLimit).trim()) ? ''
        : 'Số lượt mỗi khách phải là số nguyên từ 1 (để trống = không giới hạn)',
    });
    if (!ok) return;
    setIsLoading(true);
    try {
      const payload = {
        ...form,
        code: form.code.toUpperCase(),
        discountValue: Number(form.discountValue),
        minOrderValue: Number(form.minOrderValue) || 0,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        perUserLimit: form.perUserLimit === '' ? 0 : Number(form.perUserLimit), // 0 = không giới hạn (quy ước của API)
        expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
      };
      if (isEdit) {
        await updateCouponAPI(coupon._id, payload);
        toast.success('Cập nhật coupon thành công!');
      } else {
        await createCouponAPI(payload);
        toast.success('Tạo coupon thành công!');
      }
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Thao tác thất bại');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Chỉnh sửa coupon' : 'Tạo coupon mới'} size="md">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label className="block text-sm text-gray-400 mb-2" htmlFor={fe.idOf('code')}>Mã coupon *</label>
          <input {...fe.field('code')} name="code" value={form.code} onChange={handleChange} className="input-field uppercase" placeholder="SUMMER20" />
          <FieldError id={fe.errorId('code')}>{fe.errors.code}</FieldError>
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-2">Mô tả</label>
          <input name="description" value={form.description} onChange={handleChange} className="input-field" placeholder="Giảm 20% mùa hè" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Loại giảm giá</label>
            <select name="discountType" value={form.discountType} onChange={handleChange} className="input-field">
              {COUPON_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">
              Giá trị {form.discountType === 'percent' ? '(%)' : '(đ)'} *
            </label>
            <input {...fe.field('discountValue')} type="number" name="discountValue" value={form.discountValue} onChange={handleChange} className="input-field" placeholder={form.discountType === 'percent' ? '20' : '50000'} />
            <FieldError id={fe.errorId('discountValue')}>{fe.errors.discountValue}</FieldError>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Đơn tối thiểu (đ)</label>
            <input type="number" name="minOrderValue" value={form.minOrderValue} onChange={handleChange} className="input-field" placeholder="200000" />
          </div>
          {form.discountType === 'percent' && (
            <div>
              <label className="block text-sm text-gray-400 mb-2">Giảm tối đa (đ)</label>
              <input type="number" name="maxDiscount" value={form.maxDiscount} onChange={handleChange} className="input-field" placeholder="100000" />
            </div>
          )}
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-2" htmlFor={fe.idOf('perUserLimit')}>Số lượt mỗi khách</label>
          <input {...fe.field('perUserLimit')} type="number" min="1" step="1" name="perUserLimit" value={form.perUserLimit} onChange={handleChange} className="input-field" placeholder="Không giới hạn" />
          <p className="text-xs text-gray-400 mt-1">Mỗi tài khoản / số điện thoại được dùng mã tối đa bấy nhiêu lần. Để trống = không giới hạn.</p>
          <FieldError id={fe.errorId('perUserLimit')}>{fe.errors.perUserLimit}</FieldError>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Số lần dùng tối đa</label>
            <input type="number" name="maxUses" value={form.maxUses} onChange={handleChange} className="input-field" placeholder="Không giới hạn" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm text-gray-400">Hết hạn</label>
              <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer hover:text-white transition-colors">
                <input 
                  type="checkbox" 
                  checked={!form.expiresAt} 
                  onChange={(e) => setForm({...form, expiresAt: e.target.checked ? '' : new Date().toISOString().slice(0,10) })}
                  className="accent-primary-500"
                />
                Không bao giờ
              </label>
            </div>
            <input 
              type="date" 
              name="expiresAt" 
              value={form.expiresAt} 
              onChange={handleChange} 
              disabled={!form.expiresAt}
              className="input-field disabled:opacity-30 disabled:cursor-not-allowed" 
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <input type="checkbox" id="coupon-active" name="isActive" checked={form.isActive} onChange={handleChange} className="w-4 h-4 accent-primary-500" />
          <label htmlFor="coupon-active" className="text-sm text-gray-300">Kích hoạt coupon</label>
        </div>
        <div className="flex gap-3">
          <Button type="submit" isLoading={isLoading} className="flex-1">
            {isEdit ? 'Cập nhật' : 'Tạo coupon'}
          </Button>
          <Button type="button" onClick={onClose} variant="ghost">Hủy</Button>
        </div>
      </form>
    </Modal>
  );
};

export default CouponFormModal;
