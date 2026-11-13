"use client";
import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import AdminHeader from '@/components/admin/components/AdminHeader';
import CouponFormModal from '@/components/admin/components/CouponFormModal';
import Spinner from '@/components/ui/Spinner';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getAdminCouponsAPI, deleteCouponAPI, toggleCouponAPI } from '@/api/couponApi';
import { formatVND, formatDateOnly } from '@/utils/formatCurrency';
import { COUPON_TYPES } from '@/utils/constants';

const AdminCouponsPage = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editCoupon, setEditCoupon] = useState(null);

  const loadCoupons = useCallback(
    () => getAdminCouponsAPI()
      .then(({ data }) => data.coupons)
      .catch((error) => { toast.error('Không thể tải danh sách coupon'); throw error; }),
    []
  );
  const { data, isLoading, reload: fetchCoupons } = useAsyncData(loadCoupons);
  const coupons = data ?? [];

  useEffect(() => {
    document.title = 'Quản lý Coupon — Admin';
  }, []);

  const handleDelete = async (coupon) => {
    if (!window.confirm(`Xóa coupon "${coupon.code}"?`)) return;
    try {
      await deleteCouponAPI(coupon._id);
      toast.success('Đã xóa coupon');
      fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Xóa thất bại'); // ví dụ: mã đã có khách dùng → hãy tắt mã
    }
  };

  const handleToggle = async (coupon) => {
    try {
      await toggleCouponAPI(coupon._id);
      fetchCoupons();
    } catch {
      toast.error('Thao tác thất bại');
    }
  };

  const openCreate = () => { setEditCoupon(null); setModalOpen(true); };
  const openEdit = (c) => { setEditCoupon(c); setModalOpen(true); };

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Quản lý Coupon" />
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <p className="text-xs text-[#6B6B6B] uppercase tracking-normal">{coupons.length} coupon</p>
          <button
            onClick={openCreate}
            className="text-xs uppercase tracking-normal font-medium text-[#111] px-6 py-3 hover:bg-[#F5F5F5] transition-colors duration-150"
            style={{ border: '1px solid #111' }}
          >
            + Tạo coupon mới
          </button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                  {['Mã coupon', 'Loại', 'Giá trị', 'Điều kiện', 'Đã dùng', 'Hết hạn', 'Trạng thái', 'Thao tác'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {coupons.map((coupon) => (
                  <tr key={coupon._id} className="hover:bg-[#FAFAFA] transition-colors duration-100" style={{ borderBottom: '1px solid #F0F0F0' }}>
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-[#111] text-sm">{coupon.code}</p>
                      {coupon.description && <p className="text-xs text-[#6B6B6B] mt-0.5">{coupon.description}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">
                        {COUPON_TYPES.find((t) => t.value === coupon.discountType)?.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-semibold text-[#111]">
                        {coupon.discountType === 'percent'
                          ? `${coupon.discountValue}%`
                          : formatVND(coupon.discountValue)}
                      </span>
                      {coupon.maxDiscount && (
                        <p className="text-xs text-[#6B6B6B]">Max: {formatVND(coupon.maxDiscount)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">Từ {formatVND(coupon.minOrderValue)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">
                        {coupon.usedCount}{coupon.maxUses ? `/${coupon.maxUses}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">
                        {coupon.expiresAt ? formatDateOnly(coupon.expiresAt) : 'Không giới hạn'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => handleToggle(coupon)} className="transition-opacity hover:opacity-70">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#111]">
                          <span className={`w-1.5 h-1.5 rounded-full ${coupon.isActive ? 'bg-green-500' : 'bg-red-400'}`} />
                          {coupon.isActive ? 'Hoạt động' : 'Đã tắt'}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-3">
                        <button onClick={() => openEdit(coupon)} className="text-xs text-[#6B6B6B] hover:text-[#111] transition-colors uppercase tracking-normal">
                          Sửa
                        </button>
                        <button onClick={() => handleDelete(coupon)} className="text-xs text-[#6B6B6B] hover:text-red-500 transition-colors uppercase tracking-normal">
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {coupons.length === 0 && (
              <div className="text-center py-16 text-xs text-[#6B6B6B] uppercase tracking-normal">Chưa có coupon nào</div>
            )}
          </div>
        )}
      </div>
      <CouponFormModal isOpen={modalOpen} onClose={() => setModalOpen(false)} coupon={editCoupon} onSuccess={fetchCoupons} />
    </div>
  );
};

export default AdminCouponsPage;
